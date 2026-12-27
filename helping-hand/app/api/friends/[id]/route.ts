import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Friendship from '@/lib/models/Friendship';
import '@/lib/models/User';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { sanitizeUserSummary } from '@/lib/friendships';
import { emitToUser, isUserOnline } from '@/lib/realtime';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Friend request not found.' }, { status: 404 });
    }

    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();
    const action = String(body.action || '').trim().toLowerCase();

    if (!['accept', 'decline', 'cancel', 'remove'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
    }

    const doc = await Friendship.findById(id)
      .populate('requester', 'username name picture bio customAvatar')
      .populate('recipient', 'username name picture bio customAvatar');

    if (!doc) {
      return NextResponse.json({ error: 'Friend request not found.' }, { status: 404 });
    }

    const meId = String(currentUser._id);
    const reqUser = doc.requester as unknown as Parameters<typeof sanitizeUserSummary>[0];
    const recUser = doc.recipient as unknown as Parameters<typeof sanitizeUserSummary>[0];
    const requesterId = String(reqUser._id);
    const recipientId = String(recUser._id);

    if (meId !== requesterId && meId !== recipientId) {
      return NextResponse.json({ error: 'You do not have permission to modify this request.' }, { status: 403 });
    }

    const otherId = meId === requesterId ? recipientId : requesterId;
    const otherUser = sanitizeUserSummary(meId === requesterId ? recUser : reqUser);
    const nowIso = new Date().toISOString();

    if (action === 'accept') {
      if (doc.status !== 'pending') {
        return NextResponse.json({ error: 'This friend request is no longer pending.' }, { status: 400 });
      }
      if (meId !== recipientId) {
        return NextResponse.json({ error: 'Only the recipient can accept a friend request.' }, { status: 403 });
      }

      doc.status = 'accepted';
      doc.acceptedAt = new Date();
      await doc.save();

      emitToUser(otherId, {
        type: 'friend:accepted',
        friendshipId: String(doc._id),
        byUser: sanitizeUserSummary(currentUser),
        timestamp: nowIso,
      });
      emitToUser(otherId, { type: 'notifications:refresh', timestamp: nowIso });
      emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

      // Tell each newly connected friend whether the other is online
      if (isUserOnline(otherId)) {
        emitToUser(meId, {
          type: 'presence',
          userId: otherId,
          online: true,
          timestamp: nowIso,
        });
      }
      if (isUserOnline(meId)) {
        emitToUser(otherId, {
          type: 'presence',
          userId: meId,
          online: true,
          timestamp: nowIso,
        });
      }

      return NextResponse.json({
        status: 'friends',
        friendshipId: String(doc._id),
        user: otherUser,
        message: `You and @${otherUser.username} are now friends!`,
      });
    }

    if (action === 'decline') {
      if (doc.status !== 'pending' || meId !== recipientId) {
        return NextResponse.json({ error: 'Cannot decline this request.' }, { status: 400 });
      }
      await doc.deleteOne();

      emitToUser(otherId, {
        type: 'friend:updated',
        friendshipId: id,
        status: 'declined',
        byUserId: meId,
        timestamp: nowIso,
      });
      emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

      return NextResponse.json({ status: 'none', message: 'Friend request declined.' });
    }

    if (action === 'cancel') {
      if (doc.status !== 'pending' || meId !== requesterId) {
        return NextResponse.json({ error: 'Cannot cancel this request.' }, { status: 400 });
      }
      await doc.deleteOne();

      emitToUser(otherId, {
        type: 'friend:updated',
        friendshipId: id,
        status: 'cancelled',
        byUserId: meId,
        timestamp: nowIso,
      });
      emitToUser(otherId, { type: 'notifications:refresh', timestamp: nowIso });

      return NextResponse.json({ status: 'none', message: 'Friend request cancelled.' });
    }

    // remove friend
    await doc.deleteOne();
    emitToUser(otherId, {
      type: 'friend:updated',
      friendshipId: id,
      status: 'removed',
      byUserId: meId,
      timestamp: nowIso,
    });
    emitToUser(otherId, { type: 'notifications:refresh', timestamp: nowIso });
    emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

    return NextResponse.json({ status: 'none', message: `Removed @${otherUser.username} from friends.` });
  } catch (err: unknown) {
    console.error('PATCH /api/friends/[id] error:', err);
    return handleApiAuthError(err, 'Failed to update friend request');
  }
}
