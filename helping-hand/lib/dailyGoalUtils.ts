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
): { currentStreak: number; bestStreak: number } {
  const validSet = new Set(
    completedDateKeys.filter(
      (dk) => isValidDateKey(dk) && dk <= todayDateKey
    )
  );

  if (validSet.size === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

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
  const sorted = Array.from(validSet).sort();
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

  return { currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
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

export function formatAmount(value: number): string {
  const rounded = roundAmount(value);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}
