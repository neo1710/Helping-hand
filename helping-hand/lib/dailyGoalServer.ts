import { Types } from 'mongoose';
import DailyGoal, { IDailyGoal, DailyGoalIcon, DailyGoalStatus } from '@/lib/models/DailyGoal';
import DailyGoalLog from '@/lib/models/DailyGoalLog';
import {
  computeStreaks,
  getLastNDays,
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
  currentStreak: number;
  bestStreak: number;
}

type LeanDailyGoal = Pick<
  IDailyGoal,
  'title' | 'description' | 'target' | 'unit' | 'icon' | 'status' | 'createdAt' | 'updatedAt'
> & { _id: Types.ObjectId | string };

export async function enrichDailyGoals(
  goals: LeanDailyGoal[],
  auth0Id: string,
  dateKey: string
): Promise<DailyGoalDTO[]> {
  if (goals.length === 0) return [];

  const goalIds = goals.map((g) => g._id);
  const last7Template = getLastNDays(dateKey, 7);
  const earliest7Key = last7Template[0].dateKey;

  // Fetch all logs needed for streaks (completed logs) and the last 7 days (including partial progress)
  const logs = await DailyGoalLog.find({
    auth0Id,
    dailyGoal: { $in: goalIds },
    $or: [
      { completed: true },
      { dateKey: { $gte: earliest7Key, $lte: dateKey } },
    ],
  })
    .select('dailyGoal dateKey targetSnapshot completedAmount completed entries')
    .lean();

  const logsByGoal = new Map<string, Map<string, (typeof logs)[number]>>();
  const completedKeysByGoal = new Map<string, string[]>();

  for (const log of logs) {
    const gId = String(log.dailyGoal);
    if (!logsByGoal.has(gId)) {
      logsByGoal.set(gId, new Map());
    }
    logsByGoal.get(gId)!.set(log.dateKey, log);

    if (log.completed) {
      if (!completedKeysByGoal.has(gId)) {
        completedKeysByGoal.set(gId, []);
      }
      completedKeysByGoal.get(gId)!.push(log.dateKey);
    }
  }

  return goals.map((goal) => {
    const gId = String(goal._id);
    const goalLogs = logsByGoal.get(gId);
    const todayDoc = goalLogs?.get(dateKey);
    const completedKeys = completedKeysByGoal.get(gId) ?? [];

    const { currentStreak, bestStreak } = computeStreaks(completedKeys, dateKey);

    const last7Days: DailyGoalDayStatusDTO[] = last7Template.map((day) => {
      const log = goalLogs?.get(day.dateKey);
      return {
        ...day,
        completed: Boolean(log?.completed),
        completedAmount: roundAmount(log?.completedAmount ?? 0),
      };
    });

    const entries: DailyGoalEntryDTO[] = (todayDoc?.entries ?? [])
      .map((entry) => ({
        _id: String(entry._id ?? ''),
        amount: roundAmount(entry.amount),
        note: entry.note || '',
        loggedAt: entry.loggedAt ? new Date(entry.loggedAt).toISOString() : new Date().toISOString(),
      }))
      .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

    return {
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
      currentStreak,
      bestStreak,
    };
  });
}

export async function enrichSingleDailyGoal(
  goalId: string,
  auth0Id: string,
  dateKey: string
): Promise<DailyGoalDTO | null> {
  const goal = await DailyGoal.findOne({ _id: goalId, auth0Id }).lean();
  if (!goal) return null;
  const enriched = await enrichDailyGoals([goal], auth0Id, dateKey);
  return enriched[0] ?? null;
}
