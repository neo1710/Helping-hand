import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Goal from '@/lib/models/Goal';
import Friendship from '@/lib/models/Friendship';
import Message from '@/lib/models/Message';
import '@/lib/models/User';
import { getOrCreateCurrentUser, handleApiAuthError, rethrowIfNextInternalError } from '@/lib/userHelper';
import { sanitizeUserSummary } from '@/lib/friendships';

export async function GET() {
  try {
    const currentUser = await getOrCreateCurrentUser();
    await connectDB();

    // 1. Invitations received by the current user
    const invitations = await Goal.find({
      'members': {
        $elemMatch: {
          auth0Id: currentUser.auth0Id,
          status: 'invited',
        },
      },
    })
      .populate('creator', 'username name picture')
      .select('name goalType target unit endDate creator checkpoints rewards members')
      .lean();

    // 2. Sent join requests: Goals where current user has requested to join and is waiting for approval
    const sentRequests = await Goal.find({
      'members': {
        $elemMatch: {
          auth0Id: currentUser.auth0Id,
          status: 'pending_approval',
        },
      },
    })
      .populate('creator', 'username name picture')
      .select('name goalType target unit endDate creator members')
      .lean();

    // 3. Received join requests on goals created by current user
    const createdGoals = await Goal.find({
      $or: [
        { creator: currentUser._id },
        { creatorUserId: currentUser.auth0Id },
        { userId: currentUser.auth0Id },
      ],
      'members.status': 'pending_approval',
    })
      .populate('members.user', 'username name picture bio')
      .select('name goalType target unit members')
      .lean();

    // Flatten received join requests with user details
    const receivedRequests: Array<{
      goalId: string;
      goalName: string;
      goalType: string;
      memberId: string;
      user: {
        _id?: unknown;
        username?: string;
        name?: string;
        picture?: string;
      };
      joinedAt: Date;
    }> = [];

    for (const g of createdGoals) {
      for (const m of g.members || []) {
        if (m.status === 'pending_approval') {
          const u = m.user as { _id?: unknown; username?: string; name?: string; picture?: string } | undefined;
          receivedRequests.push({
            goalId: String(g._id),
            goalName: g.name,
            goalType: g.goalType,
            memberId: String(m._id),
            user: {
              _id: u?._id,
              username: u?.username || 'user',
              name: u?.name || 'Applicant',
              picture: u?.picture || '',
            },
            joinedAt: m.joinedAt,
          });
        }
      }
    }

    // 4. Incoming friend requests & unread message count
    const [rawFriendRequests, unreadMessagesCount] = await Promise.all([
      Friendship.find({
        recipient: currentUser._id,
        status: 'pending',
      })
        .populate('requester', 'username name picture bio customAvatar')
        .sort({ createdAt: -1 })
        .lean(),
      Message.countDocuments({
        recipient: currentUser._id,
        readAt: null,
      }),
    ]);

    const friendRequests = rawFriendRequests
      .filter((r) => Boolean(r.requester))
      .map((r) => ({
        friendshipId: String(r._id),
        createdAt: r.createdAt,
        user: sanitizeUserSummary(r.requester as unknown as Parameters<typeof sanitizeUserSummary>[0]),
      }));

    const pendingActionCount = invitations.length + receivedRequests.length;

    return NextResponse.json(
      {
        currentUserId: String(currentUser._id),
        invitations,
        sentRequests,
        receivedRequests,
        friendRequests,
        pendingFriendRequestsCount: friendRequests.length,
        unreadMessagesCount,
        pendingActionCount,
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: unknown) {
    rethrowIfNextInternalError(err);
    console.error('GET /api/notifications error:', err);
    return handleApiAuthError(err, 'Failed to fetch notifications');
  }
}

