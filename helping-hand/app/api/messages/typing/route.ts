import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { areFriends, makePairKey } from '@/lib/friendships';
import { emitToUser } from '@/lib/realtime';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();

    const friendId = String(body.friendId || '').trim();
    const isTyping = Boolean(body.isTyping);

    if (!friendId || !mongoose.Types.ObjectId.isValid(friendId)) {
      return NextResponse.json({ error: 'Invalid friend ID.' }, { status: 400 });
    }

    const meId = String(currentUser._id);
    const isFriend = await areFriends(meId, friendId);
    if (!isFriend) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }

    emitToUser(friendId, {
      type: 'typing',
      conversationKey: makePairKey(meId, friendId),
      senderId: meId,
      isTyping,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to send typing status');
  }
}
