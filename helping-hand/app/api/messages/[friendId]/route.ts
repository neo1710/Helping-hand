import { interactions, isInteraction } from '@/lib/avatarInteractions';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Message from '@/lib/models/Message';
import User from '@/lib/models/User';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { areFriends, makePairKey, sanitizeUserSummary } from '@/lib/friendships';
import { emitToUser, isUserOnline } from '@/lib/realtime';

interface RouteContext {
  params: Promise<{ friendId: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { friendId } = await context.params;
    if (!friendId || !mongoose.Types.ObjectId.isValid(friendId)) {
      return NextResponse.json({ error: 'Invalid friend ID.' }, { status: 400 });
    }

    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const meId = String(currentUser._id);

    const [isFriend, friend] = await Promise.all([
      areFriends(meId, friendId),
      User.findById(friendId)
        .select('username name picture bio customAvatar')
        .lean(),
    ]);

    if (!isFriend) {
      return NextResponse.json(
        { error: 'You must be friends to view messages.' },
        { status: 403 }
      );
    }

    if (!friend) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit')) || 60));
    const beforeParam = searchParams.get('before');

    const conversationKey = makePairKey(meId, friendId);
    const filter: Record<string, unknown> = { conversationKey };
    if (beforeParam) {
      const beforeDate = new Date(beforeParam);
      if (!Number.isNaN(beforeDate.getTime())) {
        filter.createdAt = { $lt: beforeDate };
      }
    }

    const rawMessages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const messages = rawMessages.reverse().map((m) => ({
      _id: String(m._id),
      conversationKey: m.conversationKey,
      senderId: String(m.sender),
      recipientId: String(m.recipient),
      content: m.content,
      interaction: m.interaction,
      readAt: m.readAt ? m.readAt.toISOString() : null,
      createdAt: m.createdAt.toISOString(),
    }));

    return NextResponse.json(
      {
        currentUserId: meId,
        conversationKey,
        friend: sanitizeUserSummary(friend),
        online: isUserOnline(friendId),
        messages,
        hasMore: rawMessages.length === limit,
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: unknown) {
    console.error('GET /api/messages/[friendId] error:', err);
    return handleApiAuthError(err, 'Failed to fetch messages');
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { friendId } = await context.params;
    if (!friendId || !mongoose.Types.ObjectId.isValid(friendId)) {
      return NextResponse.json({ error: 'Invalid friend ID.' }, { status: 400 });
    }

    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const meId = String(currentUser._id);

    const isFriend = await areFriends(meId, friendId);
    if (!isFriend) {
      return NextResponse.json(
        { error: 'You can only send messages to accepted friends.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const interaction: unknown = body.interaction;
    if (interaction !== undefined && !isInteraction(interaction)) {
      return NextResponse.json({ error: 'Unknown avatar interaction.' }, { status: 400 });
    }
    const content = interaction ? interactions[interaction].content : String(body.content || '').trim();
    if (!content) {
      return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }
    if (content.length > 2000) {
      return NextResponse.json({ error: 'Message must be 2000 characters or less.' }, { status: 400 });
    }

    const conversationKey = makePairKey(meId, friendId);
    const created = await Message.create({
      conversationKey,
      sender: currentUser._id,
      recipient: new mongoose.Types.ObjectId(friendId),
      content,
      interaction,
    });

    const payload = {
      _id: String(created._id),
      conversationKey: created.conversationKey,
      senderId: meId,
      recipientId: friendId,
      content: created.content,
      interaction: created.interaction,
      readAt: null,
      createdAt: created.createdAt.toISOString(),
    };

    const senderSummary = sanitizeUserSummary(currentUser);
    const nowIso = new Date().toISOString();

    // Push live to recipient AND sender's other tabs
    emitToUser(friendId, {
      type: 'message:new',
      message: payload,
      sender: senderSummary,
      timestamp: nowIso,
    });
    emitToUser(friendId, { type: 'notifications:refresh', timestamp: nowIso });
    emitToUser(meId, {
      type: 'message:new',
      message: payload,
      sender: senderSummary,
      timestamp: nowIso,
    });

    return NextResponse.json({ message: payload }, { status: 201 });
  } catch (err: unknown) {
    console.error('POST /api/messages/[friendId] error:', err);
    return handleApiAuthError(err, 'Failed to send message');
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const { friendId } = await context.params;
    if (!friendId || !mongoose.Types.ObjectId.isValid(friendId)) {
      return NextResponse.json({ error: 'Invalid friend ID.' }, { status: 400 });
    }

    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const meId = String(currentUser._id);

    const isFriend = await areFriends(meId, friendId);
    if (!isFriend) {
      return NextResponse.json(
        { error: 'You can only clear conversations with accepted friends.' },
        { status: 403 }
      );
    }

    const conversationKey = makePairKey(meId, friendId);
    const result = await Message.deleteMany({ conversationKey });
    const nowIso = new Date().toISOString();

    emitToUser(friendId, {
      type: 'conversation:cleared',
      conversationKey,
      byUserId: meId,
      timestamp: nowIso,
    });
    emitToUser(meId, {
      type: 'conversation:cleared',
      conversationKey,
      byUserId: meId,
      timestamp: nowIso,
    });
    emitToUser(friendId, { type: 'notifications:refresh', timestamp: nowIso });
    emitToUser(meId, { type: 'notifications:refresh', timestamp: nowIso });

    return NextResponse.json({
      deletedCount: result.deletedCount || 0,
      message: 'Conversation cleared permanently.',
    });
  } catch (err: unknown) {
    console.error('DELETE /api/messages/[friendId] error:', err);
    return handleApiAuthError(err, 'Failed to clear conversation');
  }
}
