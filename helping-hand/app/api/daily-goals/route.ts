import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import DailyGoal, { DAILY_GOAL_ICON_KEYS, DailyGoalIcon } from '@/lib/models/DailyGoal';
import { getOrCreateCurrentUser } from '@/lib/userHelper';
import {
  DAILY_LOG_RETENTION_DAYS,
  getLocalDateKey,
  isValidDateKey,
  roundAmount,
} from '@/lib/dailyGoalUtils';
import { enrichDailyGoals } from '@/lib/dailyGoalServer';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const { searchParams } = new URL(req.url);

    const requestedDate = searchParams.get('date') || '';
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getLocalDateKey();

    const goals = await DailyGoal.find({
      auth0Id: currentUser.auth0Id,
      status: { $ne: 'archived' },
    })
      .sort({ createdAt: -1 })
      .lean();

    // Sync any legacy streaks first, then keep only last 30 days of detailed logs
    const enriched = await enrichDailyGoals(goals, currentUser.auth0Id, dateKey, {
      includeLast30: false,
      pruneOld: true,
    });

    const activeGoals = enriched.filter((g) => g.status === 'active');
    const completedToday = activeGoals.filter((g) => g.todayLog.completed).length;
    const totalActive = activeGoals.length;
    const bestActiveStreak = activeGoals.reduce(
      (max, g) => Math.max(max, g.currentStreak),
      0
    );

    return NextResponse.json({
      dateKey,
      retentionDays: DAILY_LOG_RETENTION_DAYS,
      dailyGoals: enriched,
      summary: {
        completedToday,
        totalActive,
        remainingToday: Math.max(0, totalActive - completedToday),
        bestActiveStreak,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch daily goals';
    console.error('GET /api/daily-goals error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();

    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const rawDescription = typeof body.description === 'string' ? body.description.trim() : '';
    const parsedTarget = roundAmount(Number(body.target));
    const rawUnit = typeof body.unit === 'string' ? body.unit.trim() : '';
    const rawIcon = typeof body.icon === 'string' ? body.icon : 'target';
    const requestedDate = typeof body.date === 'string' ? body.date : '';
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getLocalDateKey();

    if (!rawTitle) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }
    if (rawTitle.length > 100) {
      return NextResponse.json({ error: 'Title must be 100 characters or fewer.' }, { status: 400 });
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      return NextResponse.json({ error: 'Target must be greater than zero.' }, { status: 400 });
    }
    if (!rawUnit) {
      return NextResponse.json({ error: 'Unit is required.' }, { status: 400 });
    }
    if (rawUnit.length > 24) {
      return NextResponse.json({ error: 'Unit must be 24 characters or fewer.' }, { status: 400 });
    }

    const icon: DailyGoalIcon = DAILY_GOAL_ICON_KEYS.includes(rawIcon as DailyGoalIcon)
      ? (rawIcon as DailyGoalIcon)
      : 'target';

    const created = await DailyGoal.create({
      user: currentUser._id,
      auth0Id: currentUser.auth0Id,
      title: rawTitle,
      description: rawDescription.slice(0, 300),
      target: parsedTarget,
      unit: rawUnit,
      icon,
      status: 'active',
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
      previousStreakState: null,
    });

    const [dailyGoal] = await enrichDailyGoals([created.toObject()], currentUser.auth0Id, dateKey, {
      includeLast30: false,
      pruneOld: false,
    });

    return NextResponse.json({ dailyGoal }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create daily goal';
    console.error('POST /api/daily-goals error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
