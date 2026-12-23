import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IDailyGoalLogEntry {
  _id?: Types.ObjectId;
  amount: number;
  note: string;
  loggedAt: Date;
}

export interface IDailyGoalLog extends Document {
  dailyGoal: Types.ObjectId;
  user: Types.ObjectId;
  auth0Id: string;
  dateKey: string; // YYYY-MM-DD in user's local timezone
  targetSnapshot: number;
  completedAmount: number;
  completed: boolean;
  entries: IDailyGoalLogEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const DailyGoalLogEntrySchema = new Schema<IDailyGoalLogEntry>(
  {
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, default: '', trim: true, maxlength: 200 },
    loggedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const DailyGoalLogSchema = new Schema<IDailyGoalLog>(
  {
    dailyGoal: { type: Schema.Types.ObjectId, ref: 'DailyGoal', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    auth0Id: { type: String, required: true, index: true },
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    targetSnapshot: { type: Number, required: true, min: 0.01 },
    completedAmount: { type: Number, default: 0, min: 0 },
    completed: { type: Boolean, default: false },
    entries: { type: [DailyGoalLogEntrySchema], default: [] },
  },
  { timestamps: true }
);

DailyGoalLogSchema.index({ dailyGoal: 1, dateKey: 1 }, { unique: true });
DailyGoalLogSchema.index({ auth0Id: 1, dateKey: 1 });

const DailyGoalLog: Model<IDailyGoalLog> =
  mongoose.models.DailyGoalLog ?? mongoose.model<IDailyGoalLog>('DailyGoalLog', DailyGoalLogSchema);

export default DailyGoalLog;
