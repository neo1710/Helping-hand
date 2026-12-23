import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import DailyGoal from '@/lib/models/DailyGoal';
import DailyGoalLog from '@/lib/models/DailyGoalLog';
import { getOrCreateCurrentUser } from '@/lib/userHelper';
import { getLocalDateKey, isValidDateKey, roundAmount } from '@/lib/dailyGoalUtils';
import { enrichSingleDailyGoal } from '@/lib/dailyGoalServer';

interface RouteContext {
  params: Promise<{ id: string }>;
}

type LogAction = 'add' | 'complete' | 'undo' | 'reset';

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();

    const action: LogAction = body.action;
    if (!['add', 'complete', 'undo', 'reset'].includes(action)) {
      return NextResponse.json(
        { error: 'Action must be one of: add, complete, undo, reset.' },
        { status: 400 }
      );
    }

    const requestedDate = typeof body.date === 'string' ? body.date : '';
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getLocalDateKey();

    const goal = await DailyGoal.findOne({ _id: id, auth0Id: currentUser.auth0Id });
    if (!goal) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    let log = await DailyGoalLog.findOne({
      dailyGoal: goal._id,
      auth0Id: currentUser.auth0Id,
      dateKey,
    });

    if (action === 'add') {
      const amount = roundAmount(Number(body.amount));
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';

      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ error: 'Amount must be greater than zero.' }, { status: 400 });
      }

      if (!log) {
        log = new DailyGoalLog({
          dailyGoal: goal._id,
          user: currentUser._id,
          auth0Id: currentUser.auth0Id,
          dateKey,
          targetSnapshot: goal.target,
          completedAmount: 0,
          completed: false,
          entries: [],
        });
      }

      log.targetSnapshot = goal.target;
      log.entries.push({ amount, note, loggedAt: new Date() });
      log.completedAmount = roundAmount(
        log.entries.reduce((sum, entry) => sum + entry.amount, 0)
      );
      log.completed = log.completedAmount >= log.targetSnapshot;
      await log.save();
    } else if (action === 'complete') {
      if (!log) {
        log = new DailyGoalLog({
          dailyGoal: goal._id,
          user: currentUser._id,
          auth0Id: currentUser.auth0Id,
          dateKey,
          targetSnapshot: goal.target,
          completedAmount: 0,
          completed: false,
          entries: [],
        });
      }

      log.targetSnapshot = goal.target;
      const remaining = roundAmount(Math.max(0, goal.target - log.completedAmount));
      if (remaining > 0) {
        log.entries.push({
          amount: remaining,
          note: 'Marked complete',
          loggedAt: new Date(),
        });
      }
      log.completedAmount = roundAmount(
        log.entries.reduce((sum, entry) => sum + entry.amount, 0)
      );
      log.completed = log.completedAmount >= log.targetSnapshot;
      await log.save();
    } else if (action === 'undo') {
      if (log && log.entries.length > 0) {
        const entryId = typeof body.entryId === 'string' ? body.entryId : '';
        if (entryId) {
          const idx = log.entries.findIndex((e) => String(e._id) === entryId);
          if (idx >= 0) {
            log.entries.splice(idx, 1);
          }
        } else {
          // Remove the most recently logged entry
          log.entries.pop();
        }
        log.targetSnapshot = goal.target;
        log.completedAmount = roundAmount(
          log.entries.reduce((sum, entry) => sum + entry.amount, 0)
        );
        log.completed = log.completedAmount >= log.targetSnapshot;
        await log.save();
      }
    } else if (action === 'reset') {
      if (log) {
        log.entries = [];
        log.completedAmount = 0;
        log.completed = false;
        log.targetSnapshot = goal.target;
        await log.save();
      }
    }

    const enriched = await enrichSingleDailyGoal(String(goal._id), currentUser.auth0Id, dateKey);
    return NextResponse.json({ dailyGoal: enriched });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to log daily progress';
    console.error('POST /api/daily-goals/[id]/log error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
