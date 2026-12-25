import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type DailyGoalStatus = 'active' | 'paused' | 'archived';

export type DailyGoalIcon =
  | 'target'
  | 'book'
  | 'fitness'
  | 'water'
  | 'mind'
  | 'code'
  | 'run'
  | 'music';

export const DAILY_GOAL_ICON_KEYS: DailyGoalIcon[] = [
  'target',
  'book',
  'fitness',
  'water',
  'mind',
  'code',
  'run',
  'music',
];

export interface IStreakStateSnapshot {
  dateKey: string;
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
}

export interface IDailyGoal extends Document {
  user: Types.ObjectId;
  auth0Id: string;
  title: string;
  description: string;
  target: number;
  unit: string;
  icon: DailyGoalIcon;
  status: DailyGoalStatus;
  // Persistent streak counters survive 30-day rolling log cleanup indefinitely
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
  previousStreakState: IStreakStateSnapshot | null;
  createdAt: Date;
  updatedAt: Date;
}

const StreakSnapshotSchema = new Schema<IStreakStateSnapshot>(
  {
    dateKey: { type: String, required: true },
    currentStreak: { type: Number, required: true, default: 0 },
    bestStreak: { type: Number, required: true, default: 0 },
    lastCompletedDate: { type: String, default: null },
  },
  { _id: false }
);

const DailyGoalSchema = new Schema<IDailyGoal>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    auth0Id: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    target: { type: Number, required: true, min: 0.01 },
    unit: { type: String, required: true, trim: true, maxlength: 24, default: 'minutes' },
    icon: {
      type: String,
      enum: DAILY_GOAL_ICON_KEYS,
      default: 'target',
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'archived'],
      default: 'active',
      index: true,
    },
    currentStreak: { type: Number, default: 0, min: 0 },
    bestStreak: { type: Number, default: 0, min: 0 },
    lastCompletedDate: { type: String, default: null },
    previousStreakState: { type: StreakSnapshotSchema, default: null },
  },
  { timestamps: true }
);

DailyGoalSchema.index({ auth0Id: 1, status: 1, createdAt: -1 });

const DailyGoal: Model<IDailyGoal> =
  mongoose.models.DailyGoal ?? mongoose.model<IDailyGoal>('DailyGoal', DailyGoalSchema);

export default DailyGoal;
