import { Types } from 'mongoose';
import DailyGoal, { IDailyGoal, DailyGoalIcon, DailyGoalStatus } from '@/lib/models/DailyGoal';
import DailyGoalLog from '@/lib/models/DailyGoalLog';
import {
  DAILY_LOG_RETENTION_DAYS,
  computeStreaks,
  getEffectiveCurrentStreak,
  getLastNDays,
  getRetentionCutoffDateKey,
  roundAmount,
} from '@/lib/dailyGoalUtils';

export interface DailyGoalEntryDTO {
  _id: string;
  amount: number;
  note: string;
  loggedAt: string;
}

export interface DailyGoalDayStatusDTO {
  dateKey: string;
  label: string;
  dayNumber: number;
  isToday: boolean;
  completed: boolean;
  completedAmount: number;
}

export interface DailyGoalDTO {
  _id: string;
  title: string;
  description: string;
  target: number;
  unit: string;
  icon: DailyGoalIcon;
  status: DailyGoalStatus;
  createdAt: string;
  updatedAt: string;
  todayLog: {
    dateKey: string;
    targetSnapshot: number;
    completedAmount: number;
    completed: boolean;
    entries: DailyGoalEntryDTO[];
  };
  last7Days: DailyGoalDayStatusDTO[];
  last30Days?: DailyGoalDayStatusDTO[];
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
  retentionDays: number;
}

type LeanDailyGoal = Pick<
  IDailyGoal,
  | 'title'
  | 'description'
  | 'target'
  | 'unit'
  | 'icon'
  | 'status'
  | 'currentStreak'
  | 'bestStreak'
  | 'lastCompletedDate'
  | 'createdAt'
  | 'updatedAt'
> & { _id: Types.ObjectId | string };

/**
 * Deletes detailed DailyGoalLog documents older than the 30-day rolling window.
 * Persistent streak fields live on DailyGoal, so streaks > 30 days are never lost.
 */
export async function pruneOldDailyGoalLogs(
  auth0Id: string,
  todayDateKey: string,
  dailyGoalId?: Types.ObjectId | string
): Promise<void> {
  const cutoffDateKey = getRetentionCutoffDateKey(todayDateKey, DAILY_LOG_RETENTION_DAYS);
  const filter: Record<string, unknown> = {
    auth0Id,
    dateKey: { $lt: cutoffDateKey },
  };
  if (dailyGoalId) {
    filter.dailyGoal = dailyGoalId;
  }
  await DailyGoalLog.deleteMany(filter);
}

/**
 * For any goal created before persistent streak fields existed (lastCompletedDate missing
 * while completed logs exist), compute and persist the streak counters BEFORE pruning old logs.
 */
async function syncLegacyStreaksIfNeeded(
  goals: LeanDailyGoal[],
  auth0Id: string,
  todayDateKey: string
): Promise<Map<string, { currentStreak: number; bestStreak: number; lastCompletedDate: string | null }>> {
  const seeded = new Map<
    string,
    { currentStreak: number; bestStreak: number; lastCompletedDate: string | null }
  >();

  const legacyGoals = goals.filter(
    (g) => g.lastCompletedDate === undefined || g.lastCompletedDate === null
  );

  if (legacyGoals.length === 0) return seeded;

  const legacyIds = legacyGoals.map((g) => g._id);
  const completedLogs = await DailyGoalLog.find({
    auth0Id,
    dailyGoal: { $in: legacyIds },
    completed: true,
  })
    .select('dailyGoal dateKey')
    .lean();

  const keysByGoal = new Map<string, string[]>();
  for (const log of completedLogs) {
    const gId = String(log.dailyGoal);
    if (!keysByGoal.has(gId)) keysByGoal.set(gId, []);
    keysByGoal.get(gId)!.push(log.dateKey);
  }

  for (const g of legacyGoals) {
    const gId = String(g._id);
    const keys = keysByGoal.get(gId) ?? [];
    if (keys.length === 0) continue;

    const computed = computeStreaks(keys, todayDateKey);
    const nextCurrent = Math.max(g.currentStreak ?? 0, computed.currentStreak);
    const nextBest = Math.max(g.bestStreak ?? 0, computed.bestStreak);
    const nextLast = computed.lastCompletedDate;

    seeded.set(gId, {
      currentStreak: nextCurrent,
      bestStreak: nextBest,
      lastCompletedDate: nextLast,
    });

    await DailyGoal.updateOne(
      { _id: g._id, auth0Id },
      {
        $set: {
          currentStreak: nextCurrent,
          bestStreak: nextBest,
          lastCompletedDate: nextLast,
        },
      }
    );
  }

  return seeded;
}

export interface EnrichOptions {
  includeLast30?: boolean;
  pruneOld?: boolean;
}

export async function enrichDailyGoals(
  goals: LeanDailyGoal[],
  auth0Id: string,
  dateKey: string,
  options: EnrichOptions = {}
): Promise<DailyGoalDTO[]> {
  if (goals.length === 0) return [];

  const { includeLast30 = false, pruneOld = false } = options;

  // 1. Seed persistent streak counters on legacy goals before any pruning occurs
  const seededStreaks = await syncLegacyStreaksIfNeeded(goals, auth0Id, dateKey);

  // 2. Enforce 30-day rolling retention for detailed daily log rows
  if (pruneOld) {
    if (goals.length === 1) {
      await pruneOldDailyGoalLogs(auth0Id, dateKey, goals[0]._id);
    } else {
      await pruneOldDailyGoalLogs(auth0Id, dateKey);
    }
  }

  const goalIds = goals.map((g) => g._id);
  const windowCount = includeLast30 ? DAILY_LOG_RETENTION_DAYS : 7;
  const windowTemplate = getLastNDays(dateKey, windowCount);
  const earliestKey = windowTemplate[0].dateKey;

  const logs = await DailyGoalLog.find({
    auth0Id,
    dailyGoal: { $in: goalIds },
    dateKey: { $gte: earliestKey, $lte: dateKey },
  })
    .select('dailyGoal dateKey targetSnapshot completedAmount completed entries')
    .lean();

  const logsByGoal = new Map<string, Map<string, (typeof logs)[number]>>();
  for (const log of logs) {
    const gId = String(log.dailyGoal);
    if (!logsByGoal.has(gId)) {
      logsByGoal.set(gId, new Map());
    }
    logsByGoal.get(gId)!.set(log.dateKey, log);
  }

  return goals.map((goal) => {
    const gId = String(goal._id);
    const goalLogs = logsByGoal.get(gId);
    const todayDoc = goalLogs?.get(dateKey);

    const seeded = seededStreaks.get(gId);
    const storedCurrent = seeded ? seeded.currentStreak : (goal.currentStreak ?? 0);
    const storedBest = seeded ? seeded.bestStreak : (goal.bestStreak ?? 0);
    const lastCompletedDate = seeded ? seeded.lastCompletedDate : (goal.lastCompletedDate ?? null);

    const effectiveCurrent = getEffectiveCurrentStreak(
      storedCurrent,
      lastCompletedDate,
      dateKey
    );
    const bestStreak = Math.max(storedBest, effectiveCurrent);

    const fullStrip: DailyGoalDayStatusDTO[] = windowTemplate.map((day) => {
      const log = goalLogs?.get(day.dateKey);
      return {
        ...day,
        completed: Boolean(log?.completed),
        completedAmount: roundAmount(log?.completedAmount ?? 0),
      };
    });

    const last7Days = fullStrip.slice(-7);

    const entries: DailyGoalEntryDTO[] = (todayDoc?.entries ?? [])
      .map((entry) => ({
        _id: String(entry._id ?? ''),
        amount: roundAmount(entry.amount),
        note: entry.note || '',
        loggedAt: entry.loggedAt ? new Date(entry.loggedAt).toISOString() : new Date().toISOString(),
      }))
      .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

    const dto: DailyGoalDTO = {
      _id: gId,
      title: goal.title,
      description: goal.description || '',
      target: goal.target,
      unit: goal.unit,
      icon: (goal.icon || 'target') as DailyGoalIcon,
      status: (goal.status || 'active') as DailyGoalStatus,
      createdAt: goal.createdAt ? new Date(goal.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: goal.updatedAt ? new Date(goal.updatedAt).toISOString() : new Date().toISOString(),
      todayLog: {
        dateKey,
        targetSnapshot: todayDoc?.targetSnapshot ?? goal.target,
        completedAmount: roundAmount(todayDoc?.completedAmount ?? 0),
        completed: Boolean(todayDoc?.completed),
        entries,
      },
      last7Days,
      currentStreak: effectiveCurrent,
      bestStreak,
      lastCompletedDate,
      retentionDays: DAILY_LOG_RETENTION_DAYS,
    };

    if (includeLast30) {
      dto.last30Days = fullStrip;
    }

    return dto;
  });
}

export async function enrichSingleDailyGoal(
  goalId: string,
  auth0Id: string,
  dateKey: string,
  options: EnrichOptions = { includeLast30: true, pruneOld: true }
): Promise<DailyGoalDTO | null> {
  const goal = await DailyGoal.findOne({ _id: goalId, auth0Id }).lean();
  if (!goal) return null;
  const enriched = await enrichDailyGoals([goal], auth0Id, dateKey, options);
  return enriched[0] ?? null;
}

/**
 * Helper to fetch recent completed dateKeys within the 30-day window
 * for fallback streak transitions (e.g., if backfilling or undoing).
 */
export async function getRecentCompletedDateKeys(
  auth0Id: string,
  dailyGoalId: Types.ObjectId | string,
  todayDateKey: string
): Promise<string[]> {
  const cutoff = getRetentionCutoffDateKey(todayDateKey, DAILY_LOG_RETENTION_DAYS);
  const logs = await DailyGoalLog.find({
    auth0Id,
    dailyGoal: dailyGoalId,
    completed: true,
    dateKey: { $gte: cutoff, $lte: todayDateKey },
  })
    .select('dateKey')
    .lean();

  return logs.map((l) => l.dateKey);
}
