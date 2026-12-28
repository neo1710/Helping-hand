import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Friendship from '@/lib/models/Friendship';
import Message from '@/lib/models/Message';
import '@/lib/models/User';
import { getOrCreateCurrentUser, handleApiAuthError, rethrowIfNextInternalError } from '@/lib/userHelper';
import { sanitizeUserSummary, makePairKey } from '@/lib/friendships';
import { isUserOnline } from '@/lib/realtime';

interface PopulatedUser {
  _id: unknown;
  username?: string;
  name?: string;
  picture?: string;
  bio?: string;
  customAvatar?: Record<string, unknown>;
}

export async function GET() {
  try {
    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const me = currentUser._id;
    const meStr = String(me);

    const relationships = await Friendship.find({
      $or: [{ requester: me }, { recipient: me }],
    })
      .populate('requester', 'username name picture bio customAvatar')
      .populate('recipient', 'username name picture bio customAvatar')
      .sort({ updatedAt: -1 })
      .lean();

    // Gather unread counts grouped by sender
    const unreadAgg = await Message.aggregate<{ _id: unknown; count: number }>([
      { $match: { recipient: me, readAt: null } },
      { $group: { _id: '$sender', count: { $sum: 1 } } },
    ]);
    const unreadMap = new Map<string, number>();
    let totalUnreadMessages = 0;
    for (const row of unreadAgg) {
      unreadMap.set(String(row._id), row.count);
      totalUnreadMessages += row.count;
    }

    const acceptedFriendKeys: string[] = [];
    const friends: Array<{
      friendshipId: string;
      acceptedAt: Date | null;
      user: ReturnType<typeof sanitizeUserSummary>;
      online: boolean;
      unreadCount: number;
      conversationKey: string;
      lastMessage: {
        _id: string;
        content: string;
        senderId: string;
        createdAt: Date;
        readAt: Date | null;
      } | null;
    }> = [];

    const incomingRequests: Array<{
      friendshipId: string;
      createdAt: Date;
      user: ReturnType<typeof sanitizeUserSummary>;
      online: boolean;
    }> = [];

    const outgoingRequests: Array<{
      friendshipId: string;
      createdAt: Date;
      user: ReturnType<typeof sanitizeUserSummary>;
    }> = [];

    for (const rel of relationships) {
      const reqUser = rel.requester as unknown as PopulatedUser | null;
      const recUser = rel.recipient as unknown as PopulatedUser | null;
      if (!reqUser || !recUser) continue;

      const isRequester = String(reqUser._id) === meStr;
      const otherRaw = isRequester ? recUser : reqUser;
      const other = sanitizeUserSummary(otherRaw as Parameters<typeof sanitizeUserSummary>[0]);
      const otherId = other._id;

      if (rel.status === 'accepted') {
        const conversationKey = makePairKey(meStr, otherId);
        acceptedFriendKeys.push(conversationKey);
        friends.push({
          friendshipId: String(rel._id),
          acceptedAt: rel.acceptedAt || rel.updatedAt || null,
          user: other,
          online: isUserOnline(otherId),
          unreadCount: unreadMap.get(otherId) || 0,
          conversationKey,
          lastMessage: null,
        });
      } else if (isRequester) {
        outgoingRequests.push({
          friendshipId: String(rel._id),
          createdAt: rel.createdAt,
          user: other,
        });
      } else {
        incomingRequests.push({
          friendshipId: String(rel._id),
          createdAt: rel.createdAt,
          user: other,
          online: isUserOnline(otherId),
        });
      }
    }

    // Fetch latest message per accepted conversation
    if (acceptedFriendKeys.length > 0) {
      const lastMessages = await Message.aggregate<{
        _id: string;
        doc: {
          _id: unknown;
          content: string;
          sender: unknown;
          createdAt: Date;
          readAt: Date | null;
        };
      }>([
        { $match: { conversationKey: { $in: acceptedFriendKeys } } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: '$conversationKey', doc: { $first: '$$ROOT' } } },
      ]);

      const lastMsgMap = new Map(lastMessages.map((m) => [m._id, m.doc]));
      for (const f of friends) {
        const lm = lastMsgMap.get(f.conversationKey);
        if (lm) {
          f.lastMessage = {
            _id: String(lm._id),
            content: lm.content,
            senderId: String(lm.sender),
            createdAt: lm.createdAt,
            readAt: lm.readAt || null,
          };
        }
      }

      // Sort friends: unread first, then most recent message, then acceptedAt desc
      friends.sort((a, b) => {
        const aTime = a.lastMessage
          ? new Date(a.lastMessage.createdAt).getTime()
          : a.acceptedAt
          ? new Date(a.acceptedAt).getTime()
          : 0;
        const bTime = b.lastMessage
          ? new Date(b.lastMessage.createdAt).getTime()
          : b.acceptedAt
          ? new Date(b.acceptedAt).getTime()
          : 0;
        return bTime - aTime;
      });
    }

    return NextResponse.json(
      {
        currentUserId: meStr,
        currentUser: sanitizeUserSummary(currentUser),
        friends,
        incomingRequests,
        outgoingRequests,
        totalUnreadMessages,
        pendingRequestCount: incomingRequests.length,
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: unknown) {
    rethrowIfNextInternalError(err);
    console.error('GET /api/friends error:', err);
    return handleApiAuthError(err, 'Failed to fetch friends');
  }
}
