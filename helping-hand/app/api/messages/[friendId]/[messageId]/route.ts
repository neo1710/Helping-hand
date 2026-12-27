import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Message from '@/lib/models/Message';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { areFriends, makePairKey } from '@/lib/friendships';
import { emitToUser } from '@/lib/realtime';

interface RouteContext {
  params: Promise<{ friendId: string; messageId: string }>;
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const { friendId, messageId } = await context.params;
    if (
      !friendId ||
      !messageId ||
      !mongoose.Types.ObjectId.isValid(friendId) ||
      !mongoose.Types.ObjectId.isValid(messageId)
    ) {
      return NextResponse.json({ error: 'Invalid friend or message ID.' }, { status: 400 });
    }

    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const meId = String(currentUser._id);

    const isFriend = await areFriends(meId, friendId);
    if (!isFriend) {
      return NextResponse.json(
        { error: 'You can only delete messages in your friend conversations.' },
        { status: 403 }
      );
    }

    const conversationKey = makePairKey(meId, friendId);
    const msg = await Message.findOne({ _id: messageId, conversationKey });

    if (!msg) {
      return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
    }

    const isParticipant = String(msg.sender) === meId || String(msg.recipient) === meId;
    if (!isParticipant) {
      return NextResponse.json({ error: 'You do not have permission to delete this message.' }, { status: 403 });
    }

    await msg.deleteOne();
    const nowIso = new Date().toISOString();

    emitToUser(friendId, {
      type: 'message:deleted',
      conversationKey,
      messageId,
      byUserId: meId,
      timestamp: nowIso,
    });
    emitToUser(meId, {
      type: 'message:deleted',
      conversationKey,
      messageId,
      byUserId: meId,
      timestamp: nowIso,
    });
    emitToUser(friendId, { type: 'notifications:refresh', timestamp: nowIso });
    emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

    return NextResponse.json({ messageId, message: 'Message deleted permanently.' });
  } catch (err: unknown) {
    console.error('DELETE /api/messages/[friendId]/[messageId] error:', err);
    return handleApiAuthError(err, 'Failed to delete message');
  }
}
