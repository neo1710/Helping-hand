import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Message from '@/lib/models/Message';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { areFriends, makePairKey } from '@/lib/friendships';
import { emitToUser } from '@/lib/realtime';

interface RouteContext {
  params: Promise<{ friendId: string }>;
}

export async function POST(_req: NextRequest, context: RouteContext) {
  try {
    const { friendId } = await context.params;
    if (!friendId || !mongoose.Types.ObjectId.isValid(friendId)) {
      return NextResponse.json({ error: 'Invalid friend ID.' }, { status: 400 });
    }

    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const meId = String(currentUser._id);

    const isFriend = await areFriends(meId, friendId);
    if (!isFriend) {
      return NextResponse.json({ error: 'Not friends.' }, { status: 403 });
    }

    const conversationKey = makePairKey(meId, friendId);
    const readAt = new Date();
    const result = await Message.updateMany(
      {
        conversationKey,
        sender: new mongoose.Types.ObjectId(friendId),
        recipient: currentUser._id,
        readAt: null,
      },
      { $set: { readAt } }
    );

    const nowIso = readAt.toISOString();
    if (result.modifiedCount > 0) {
      emitToUser(friendId, {
        type: 'message:read',
        conversationKey,
        readerId: meId,
        readAt: nowIso,
        timestamp: nowIso,
      });
    }
    emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

    return NextResponse.json({ updated: result.modifiedCount, readAt: nowIso });
  } catch (err: unknown) {
    console.error('POST /api/messages/[friendId]/read error:', err);
    return handleApiAuthError(err, 'Failed to mark messages read');
  }
}
