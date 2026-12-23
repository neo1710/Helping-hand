import {
  FiTarget,
  FiBookOpen,
  FiActivity,
  FiDroplet,
  FiSun,
  FiCode,
  FiZap,
  FiMusic,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import type { DailyGoalIcon } from '@/lib/models/DailyGoal';

export interface DailyGoalIconOption {
  key: DailyGoalIcon;
  label: string;
  Icon: IconType;
  accent: string;
  softBg: string;
}

export const DAILY_GOAL_ICON_OPTIONS: DailyGoalIconOption[] = [
  { key: 'target', label: 'Focus', Icon: FiTarget, accent: '#06b6d4', softBg: 'rgba(6, 182, 212, 0.14)' },
  { key: 'book', label: 'Reading', Icon: FiBookOpen, accent: '#38bdf8', softBg: 'rgba(56, 189, 248, 0.14)' },
  { key: 'fitness', label: 'Workout', Icon: FiActivity, accent: '#10b981', softBg: 'rgba(16, 185, 129, 0.14)' },
  { key: 'run', label: 'Energy', Icon: FiZap, accent: '#f59e0b', softBg: 'rgba(245, 158, 11, 0.14)' },
  { key: 'water', label: 'Hydrate', Icon: FiDroplet, accent: '#0ea5e9', softBg: 'rgba(14, 165, 233, 0.14)' },
  { key: 'mind', label: 'Mindful', Icon: FiSun, accent: '#14b8a6', softBg: 'rgba(20, 184, 166, 0.14)' },
  { key: 'code', label: 'Coding', Icon: FiCode, accent: '#818cf8', softBg: 'rgba(129, 140, 248, 0.14)' },
  { key: 'music', label: 'Practice', Icon: FiMusic, accent: '#f472b6', softBg: 'rgba(244, 114, 182, 0.14)' },
];

export function getDailyGoalIconOption(key?: string): DailyGoalIconOption {
  return (
    DAILY_GOAL_ICON_OPTIONS.find((item) => item.key === key) ??
    DAILY_GOAL_ICON_OPTIONS[0]
  );
}

export interface DailyGoalStarter {
  title: string;
  description: string;
  target: number;
  unit: string;
  icon: DailyGoalIcon;
}

export const DAILY_GOAL_STARTERS: DailyGoalStarter[] = [
  {
    title: 'Book Reading',
    description: 'Read non-fiction or fiction without distractions',
    target: 50,
    unit: 'minutes',
    icon: 'book',
  },
  {
    title: 'Push-ups',
    description: 'Break into sets throughout the day',
    target: 100,
    unit: 'reps',
    icon: 'fitness',
  },
  {
    title: 'Drink Water',
    description: 'Stay consistently hydrated from morning to night',
    target: 8,
    unit: 'glasses',
    icon: 'water',
  },
];
