import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import Friendship from '@/lib/models/Friendship';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';
import { sanitizeUserSummary, type RelationshipStatus } from '@/lib/friendships';
import { isUserOnline } from '@/lib/realtime';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const me = currentUser._id;
    const meStr = String(me);

    const { searchParams } = new URL(req.url);
    const rawQuery = (searchParams.get('q') || '').trim().replace(/^@/, '');

    const userFilter: Record<string, unknown> = {
      _id: { $ne: me },
    };

    if (rawQuery.length > 0) {
      const rx = new RegExp(escapeRegex(rawQuery), 'i');
      userFilter.$or = [{ username: rx }, { name: rx }];
    }

    const candidates = await User.find(userFilter)
      .select('username name picture bio customAvatar createdAt')
      .sort({ createdAt: -1 })
      .limit(rawQuery ? 15 : 12)
      .lean();

    if (candidates.length === 0) {
      return NextResponse.json({ users: [] });
    }

    const candidateIds = candidates.map((u) => u._id);

    const relationships = await Friendship.find({
      $or: [
        { requester: me, recipient: { $in: candidateIds } },
        { recipient: me, requester: { $in: candidateIds } },
      ],
    })
      .select('_id requester recipient status')
      .lean();

    const relMap = new Map<string, { status: RelationshipStatus; friendshipId: string }>();
    for (const rel of relationships) {
      const isRequester = String(rel.requester) === meStr;
      const otherId = String(isRequester ? rel.recipient : rel.requester);
      let status: RelationshipStatus = 'none';
      if (rel.status === 'accepted') status = 'friends';
      else if (isRequester) status = 'outgoing_pending';
      else status = 'incoming_pending';
      relMap.set(otherId, { status, friendshipId: String(rel._id) });
    }

    const users = candidates.map((u) => {
      const id = String(u._id);
      const rel = relMap.get(id);
      return {
        ...sanitizeUserSummary(u),
        friendshipStatus: rel?.status || 'none',
        friendshipId: rel?.friendshipId || null,
        online: rel?.status === 'friends' ? isUserOnline(id) : false,
      };
    });

    return NextResponse.json({ users });
  } catch (err: unknown) {
    console.error('GET /api/friends/search error:', err);
    return handleApiAuthError(err, 'Failed to search users');
  }
}
