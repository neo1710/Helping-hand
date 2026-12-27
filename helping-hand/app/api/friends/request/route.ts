import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import Friendship from '@/lib/models/Friendship';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { makePairKey, sanitizeUserSummary } from '@/lib/friendships';
import { emitToUser } from '@/lib/realtime';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();

    const userId = body.userId ? String(body.userId).trim() : '';
    const rawUsername = body.username ? String(body.username).trim().replace(/^@/, '').toLowerCase() : '';

    if (!userId && !rawUsername) {
      return NextResponse.json({ error: 'Please provide a username or user ID.' }, { status: 400 });
    }

    let targetUser = null;
    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return NextResponse.json({ error: 'Invalid user ID.' }, { status: 400 });
      }
      targetUser = await User.findById(userId);
    } else {
      targetUser = await User.findOne({ username: rawUsername });
    }

    if (!targetUser) {
      return NextResponse.json(
        { error: rawUsername ? `User @${rawUsername} not found.` : 'User not found.' },
        { status: 404 }
      );
    }

    const meId = String(currentUser._id);
    const targetId = String(targetUser._id);

    if (meId === targetId) {
      return NextResponse.json({ error: 'You cannot send a friend request to yourself.' }, { status: 400 });
    }

    const pairKey = makePairKey(meId, targetId);
    const existing = await Friendship.findOne({ pairKey });
    const nowIso = new Date().toISOString();

    if (existing) {
      if (existing.status === 'accepted') {
        return NextResponse.json({
          status: 'friends',
          friendshipId: String(existing._id),
          message: `You are already friends with @${targetUser.username}.`,
        });
      }

      if (String(existing.requester) === meId) {
        return NextResponse.json({
          status: 'outgoing_pending',
          friendshipId: String(existing._id),
          message: `Friend request already sent to @${targetUser.username}.`,
        });
      }

      // Mutual request: the other person already sent a request -> accept it!
      existing.status = 'accepted';
      existing.acceptedAt = new Date();
      await existing.save();

      emitToUser(targetId, {
        type: 'friend:accepted',
        friendshipId: String(existing._id),
        byUser: sanitizeUserSummary(currentUser),
        timestamp: nowIso,
      });
      emitToUser(targetId, { type: 'notifications:refresh', timestamp: nowIso });
      emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

      return NextResponse.json({
        status: 'friends',
        friendshipId: String(existing._id),
        message: `You and @${targetUser.username} are now friends!`,
        user: sanitizeUserSummary(targetUser),
      });
    }

    const created = await Friendship.create({
      requester: currentUser._id,
      recipient: targetUser._id,
      pairKey,
      status: 'pending',
    });

    // Live push to recipient
    emitToUser(targetId, {
      type: 'friend:request',
      friendshipId: String(created._id),
      fromUser: sanitizeUserSummary(currentUser),
      timestamp: nowIso,
    });
    emitToUser(targetId, { type: 'notifications:refresh', timestamp: nowIso });

    return NextResponse.json(
      {
        status: 'outgoing_pending',
        friendshipId: String(created._id),
        message: `Friend request sent to @${targetUser.username}!`,
        user: sanitizeUserSummary(targetUser),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('POST /api/friends/request error:', err);
    return handleApiAuthError(err, 'Failed to send friend request');
  }
}
