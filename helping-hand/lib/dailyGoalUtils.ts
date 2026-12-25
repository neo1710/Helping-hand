export const DAILY_GOAL_UNITS = [
  'minutes',
  'reps',
  'pages',
  'km',
  'glasses',
  'sessions',
  'hours',
  'steps',
] as const;

export const DAILY_LOG_RETENTION_DAYS = 30;

export function roundAmount(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

/**
 * Earliest dateKey kept in DailyGoalLog for a 30-day rolling window
 * (inclusive: today + previous 29 days = 30 days).
 */
export function getRetentionCutoffDateKey(
  todayDateKey: string,
  retentionDays: number = DAILY_LOG_RETENTION_DAYS
): string {
  return shiftDateKey(todayDateKey, -(Math.max(1, retentionDays) - 1));
}

export interface DayStripItem {
  dateKey: string;
  label: string;
  dayNumber: number;
  isToday: boolean;
}

const SHORT_WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function getLastNDays(endDateKey: string, count = 7): DayStripItem[] {
  const days: DayStripItem[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dk = shiftDateKey(endDateKey, -i);
    const [y, m, d] = dk.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    days.push({
      dateKey: dk,
      label: SHORT_WEEKDAYS[dt.getUTCDay()],
      dayNumber: d,
      isToday: i === 0,
    });
  }
  return days;
}

export function computeStreaks(
  completedDateKeys: string[],
  todayDateKey: string
): { currentStreak: number; bestStreak: number; lastCompletedDate: string | null } {
  const validSet = new Set(
    completedDateKeys.filter(
      (dk) => isValidDateKey(dk) && dk <= todayDateKey
    )
  );

  if (validSet.size === 0) {
    return { currentStreak: 0, bestStreak: 0, lastCompletedDate: null };
  }

  const sorted = Array.from(validSet).sort();
  const lastCompletedDate = sorted[sorted.length - 1];

  // Current streak: start from today if completed, otherwise from yesterday
  // so an active streak is not shown as 0 before today's session.
  let currentStreak = 0;
  let cursor = validSet.has(todayDateKey)
    ? todayDateKey
    : shiftDateKey(todayDateKey, -1);

  while (validSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Best streak: longest consecutive run across all completed dates
  let bestStreak = 1;
  let run = 1;

  for (let i = 1; i < sorted.length; i++) {
    if (shiftDateKey(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    lastCompletedDate,
  };
}

export interface StreakStateSnapshot {
  dateKey: string;
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
}

export interface PersistentStreakState {
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
  previousStreakState: StreakStateSnapshot | null;
}

/**
 * Returns the live displayed current streak from persistent counters.
 * If the last completion was before yesterday, the streak has expired (0).
 */
export function getEffectiveCurrentStreak(
  storedCurrentStreak: number,
  lastCompletedDate: string | null,
  todayDateKey: string
): number {
  if (!lastCompletedDate || storedCurrentStreak <= 0) return 0;
  const yesterday = shiftDateKey(todayDateKey, -1);
  if (lastCompletedDate === todayDateKey || lastCompletedDate === yesterday) {
    return storedCurrentStreak;
  }
  return 0;
}

/**
 * Updates persistent streak counters when a goal's completion status for `dateKey` changes.
 * Supports unlimited streak lengths (> 30 days) even when older DailyGoalLog rows are pruned,
 * and cleanly restores the prior streak if today's completion is undone.
 */
export function applyStreakTransition(
  current: PersistentStreakState,
  dateKey: string,
  wasCompleted: boolean,
  isNowCompleted: boolean,
  fallbackCompletedKeys: string[] = []
): PersistentStreakState {
  if (wasCompleted === isNowCompleted) {
    return current;
  }

  // Transition: false -> true (newly completed for dateKey)
  if (!wasCompleted && isNowCompleted) {
    const yesterday = shiftDateKey(dateKey, -1);
    const snapshot: StreakStateSnapshot = {
      dateKey,
      currentStreak: current.currentStreak,
      bestStreak: current.bestStreak,
      lastCompletedDate: current.lastCompletedDate,
    };

    // Completing today (or latest date)
    if (!current.lastCompletedDate || dateKey > current.lastCompletedDate) {
      const nextCurrent =
        current.lastCompletedDate === yesterday ? current.currentStreak + 1 : 1;
      const nextBest = Math.max(current.bestStreak, nextCurrent);
      return {
        currentStreak: nextCurrent,
        bestStreak: nextBest,
        lastCompletedDate: dateKey,
        previousStreakState: snapshot,
      };
    }

    // Already completed on same day (should be rare if wasCompleted=false)
    if (current.lastCompletedDate === dateKey) {
      const nextCurrent = Math.max(1, current.currentStreak);
      return {
        currentStreak: nextCurrent,
        bestStreak: Math.max(current.bestStreak, nextCurrent),
        lastCompletedDate: dateKey,
        previousStreakState: current.previousStreakState,
      };
    }

    // Backfilling an older date inside the 30-day window
    const recomputed = computeStreaks(
      Array.from(new Set([...fallbackCompletedKeys, dateKey])),
      current.lastCompletedDate
    );
    return {
      currentStreak: Math.max(current.currentStreak, recomputed.currentStreak),
      bestStreak: Math.max(current.bestStreak, recomputed.bestStreak),
      lastCompletedDate: current.lastCompletedDate,
      previousStreakState: snapshot,
    };
  }

  // Transition: true -> false (undone / reset for dateKey)
  if (
    current.previousStreakState &&
    current.previousStreakState.dateKey === dateKey &&
    current.lastCompletedDate === dateKey
  ) {
    return {
      currentStreak: current.previousStreakState.currentStreak,
      bestStreak: current.previousStreakState.bestStreak,
      lastCompletedDate: current.previousStreakState.lastCompletedDate,
      previousStreakState: null,
    };
  }

  // Fallback recompute from remaining 30-day logs (preserving bestStreak high-water mark)
  const remaining = fallbackCompletedKeys.filter((dk) => dk !== dateKey);
  const recomputed = computeStreaks(remaining, dateKey);
  return {
    currentStreak: recomputed.currentStreak,
    bestStreak: Math.max(current.bestStreak, recomputed.bestStreak),
    lastCompletedDate: recomputed.lastCompletedDate,
    previousStreakState: null,
  };
}

// ── Time-Based Goal Helpers (Dynamic Timer) ──

const SECOND_UNITS = new Set(['s', 'sec', 'secs', 'second', 'seconds']);
const MINUTE_UNITS = new Set(['m', 'min', 'mins', 'minute', 'minutes']);
const HOUR_UNITS = new Set(['h', 'hr', 'hrs', 'hour', 'hours']);

export function unitToSeconds(unit: string): number | null {
  const normalized = unit.trim().toLowerCase();
  if (SECOND_UNITS.has(normalized)) return 1;
  if (MINUTE_UNITS.has(normalized)) return 60;
  if (HOUR_UNITS.has(normalized)) return 3600;
  return null;
}

export function isTimeUnit(unit: string): boolean {
  return unitToSeconds(unit) !== null;
}

export function getTargetDurationSeconds(target: number, unit: string): number | null {
  const factor = unitToSeconds(unit);
  if (factor === null || !Number.isFinite(target) || target <= 0) return null;
  return Math.max(1, Math.round(target * factor));
}

export function secondsToUnitAmount(seconds: number, unit: string): number {
  const factor = unitToSeconds(unit);
  if (factor === null || !Number.isFinite(seconds) || seconds <= 0) return 0;
  return roundAmount(seconds / factor);
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getQuickIncrements(target: number): number[] {
  if (!Number.isFinite(target) || target <= 1) return [];

  if (target <= 5) return [1];
  if (target <= 10) return [1, Math.ceil(target / 2)];
  if (target <= 20) return [5, 10];
  if (target <= 30) return [10, 15];
  if (target <= 60) return [10, 25];
  if (target <= 120) return [25, 50];
  if (target <= 500) return [50, 100];
  if (target <= 2000) return [250, 500];

  const quarter = roundNice(target / 4);
  const tenth = roundNice(target / 10);
  const result = Array.from(new Set([tenth, quarter])).filter(
    (n) => n > 0 && n < target
  );
  return result.sort((a, b) => a - b);
}

function roundNice(value: number): number {
  if (value < 10) return Math.max(1, Math.round(value));
  const pow = Math.pow(10, Math.floor(Math.log10(value)) - 1);
  return Math.round(value / pow) * pow;
}

export function formatReadableDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatAmount(value: number): string {
  const rounded = roundAmount(value);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}
