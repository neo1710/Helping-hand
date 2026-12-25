import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import DailyGoal, {
  DAILY_GOAL_ICON_KEYS,
  DailyGoalIcon,
  DailyGoalStatus,
} from '@/lib/models/DailyGoal';
import DailyGoalLog from '@/lib/models/DailyGoalLog';
import { getOrCreateCurrentUser } from '@/lib/userHelper';
import {
  applyStreakTransition,
  getLocalDateKey,
  isValidDateKey,
  roundAmount,
} from '@/lib/dailyGoalUtils';
import {
  enrichSingleDailyGoal,
  getRecentCompletedDateKeys,
} from '@/lib/dailyGoalServer';

interface RouteContext {
  params: Promise<{ id: string }>;
}

const ALLOWED_STATUSES: DailyGoalStatus[] = ['active', 'paused', 'archived'];

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const { searchParams } = new URL(req.url);
    const requestedDate = searchParams.get('date') || '';
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getLocalDateKey();

    const dailyGoal = await enrichSingleDailyGoal(id, currentUser.auth0Id, dateKey, {
      includeLast30: true,
      pruneOld: true,
    });

    if (!dailyGoal) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    return NextResponse.json({ dailyGoal, dateKey });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load daily goal';
    console.error('GET /api/daily-goals/[id] error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();

    const goal = await DailyGoal.findOne({ _id: id, auth0Id: currentUser.auth0Id });
    if (!goal) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    const requestedDate = typeof body.date === 'string' ? body.date : '';
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getLocalDateKey();

    let targetChanged = false;

    if (body.title !== undefined) {
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        return NextResponse.json({ error: 'Title cannot be empty.' }, { status: 400 });
      }
      if (title.length > 100) {
        return NextResponse.json({ error: 'Title must be 100 characters or fewer.' }, { status: 400 });
      }
      goal.title = title;
    }

    if (body.description !== undefined) {
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      goal.description = description.slice(0, 300);
    }

    if (body.target !== undefined) {
      const parsedTarget = roundAmount(Number(body.target));
      if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
        return NextResponse.json({ error: 'Target must be greater than zero.' }, { status: 400 });
      }
      if (parsedTarget !== goal.target) {
        goal.target = parsedTarget;
        targetChanged = true;
      }
    }

    if (body.unit !== undefined) {
      const unit = typeof body.unit === 'string' ? body.unit.trim() : '';
      if (!unit) {
        return NextResponse.json({ error: 'Unit cannot be empty.' }, { status: 400 });
      }
      if (unit.length > 24) {
        return NextResponse.json({ error: 'Unit must be 24 characters or fewer.' }, { status: 400 });
      }
      goal.unit = unit;
    }

    if (body.icon !== undefined && typeof body.icon === 'string') {
      if (DAILY_GOAL_ICON_KEYS.includes(body.icon as DailyGoalIcon)) {
        goal.icon = body.icon as DailyGoalIcon;
      }
    }

    if (body.status !== undefined) {
      if (!ALLOWED_STATUSES.includes(body.status as DailyGoalStatus)) {
        return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
      }
      goal.status = body.status as DailyGoalStatus;
    }

    // Update only today's log snapshot if target changed; past days keep their original targetSnapshot
    if (targetChanged) {
      const todayLog = await DailyGoalLog.findOne({
        dailyGoal: goal._id,
        auth0Id: currentUser.auth0Id,
        dateKey,
      });
      if (todayLog) {
        const wasCompleted = Boolean(todayLog.completed);
        todayLog.targetSnapshot = goal.target;
        todayLog.completed = todayLog.completedAmount >= goal.target;
        await todayLog.save();

        if (wasCompleted !== todayLog.completed) {
          const fallbackKeys = await getRecentCompletedDateKeys(
            currentUser.auth0Id,
            goal._id,
            dateKey
          );
          const nextStreak = applyStreakTransition(
            {
              currentStreak: goal.currentStreak ?? 0,
              bestStreak: goal.bestStreak ?? 0,
              lastCompletedDate: goal.lastCompletedDate ?? null,
              previousStreakState: goal.previousStreakState ?? null,
            },
            dateKey,
            wasCompleted,
            todayLog.completed,
            fallbackKeys
          );
          goal.currentStreak = nextStreak.currentStreak;
          goal.bestStreak = nextStreak.bestStreak;
          goal.lastCompletedDate = nextStreak.lastCompletedDate;
          goal.previousStreakState = nextStreak.previousStreakState;
        }
      }
    }

    await goal.save();

    const enriched = await enrichSingleDailyGoal(String(goal._id), currentUser.auth0Id, dateKey, {
      includeLast30: true,
      pruneOld: false,
    });

    return NextResponse.json({ dailyGoal: enriched });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update daily goal';
    console.error('PATCH /api/daily-goals/[id] error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    await connectDB();
    const currentUser = await getOrCreateCurrentUser();

    const deleted = await DailyGoal.findOneAndDelete({
      _id: id,
      auth0Id: currentUser.auth0Id,
    });

    if (!deleted) {
      return NextResponse.json({ error: 'Daily goal not found.' }, { status: 404 });
    }

    await DailyGoalLog.deleteMany({
      dailyGoal: deleted._id,
      auth0Id: currentUser.auth0Id,
    });

    return NextResponse.json({ success: true, deletedId: String(deleted._id) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete daily goal';
    console.error('DELETE /api/daily-goals/[id] error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
