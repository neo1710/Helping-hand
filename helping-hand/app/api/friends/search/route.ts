import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import Friendship from '@/lib/models/Friendship';
import { getOrCreateCurrentUser, handleApiAuthError, rethrowIfNextInternalError } from '@/lib/userHelper';
import { sanitizeUserSummary, type RelationshipStatus } from '@/lib/friendships';
import { isUserOnline } from '@/lib/realtime';

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getOrCreateCurrentUser();
    await connectDB();
    const me = currentUser._id;
    const meStr = String(me);

    const { searchParams } = new URL(req.url);
    const rawQuery = (searchParams.get('q') || '').trim().toLowerCase();

    if (!rawQuery) {
      return NextResponse.json({ users: [], requiresQuery: true });
    }

    const isEmailQuery = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawQuery);
    const cleanUsername = rawQuery.replace(/^@/, '');
    const isUsernameQuery = /^[a-z0-9_]{3,30}$/.test(cleanUsername);

    // Only allow exact email or exact username lookups — never list or fuzzy-search users.
    if (!isEmailQuery && !isUsernameQuery) {
      return NextResponse.json({ users: [], requiresQuery: true });
    }

    const lookupFilter: Record<string, unknown> = isEmailQuery
      ? { email: rawQuery }
      : { username: cleanUsername };

    const matched = await User.findOne({
      _id: { $ne: me },
      ...lookupFilter,
    })
      .select('username name picture bio customAvatar createdAt')
      .lean();

    if (!matched) {
      return NextResponse.json({ users: [] });
    }

    const matchedId = String(matched._id);
    const rel = await Friendship.findOne({
      $or: [
        { requester: me, recipient: matched._id },
        { recipient: me, requester: matched._id },
      ],
    })
      .select('_id requester recipient status')
      .lean();

    let status: RelationshipStatus = 'none';
    let friendshipId: string | null = null;
    if (rel) {
      friendshipId = String(rel._id);
      if (rel.status === 'accepted') status = 'friends';
      else if (String(rel.requester) === meStr) status = 'outgoing_pending';
      else status = 'incoming_pending';
    }

    return NextResponse.json({
      users: [
        {
          ...sanitizeUserSummary(matched),
          friendshipStatus: status,
          friendshipId,
          online: status === 'friends' ? isUserOnline(matchedId) : false,
        },
      ],
    });
  } catch (err: unknown) {
    rethrowIfNextInternalError(err);
    console.error('GET /api/friends/search error:', err);
    return handleApiAuthError(err, 'Failed to search users');
  }
}
