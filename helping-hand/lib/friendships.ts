import mongoose from 'mongoose';
import Friendship from './models/Friendship';
import type { ICustomAvatar } from './models/User';

export type RelationshipStatus =
  | 'self'
  | 'none'
  | 'friends'
  | 'outgoing_pending'
  | 'incoming_pending';

export interface SafeUserSummary {
  _id: string;
  username: string;
  name: string;
  picture: string;
  bio: string;
  customAvatar?: ICustomAvatar | null;
}

export const DEFAULT_CUSTOM_AVATAR: ICustomAvatar = {
  name: 'Hero Companion',
  tone: '#06b6d4',
  skin: '#f0c4a0',
  hairStyle: 'short',
  hairColor: '#2b2118',
  eyesColor: '#1a1a2e',
  clothingStyle: 'hoodie',
  outfitColor: '#1e293b',
  pantsStyle: 'joggers',
  pantsColor: '#0f172a',
  accessory: 'none',
  backGear: 'none',
  auraEffect: 'ring',
  expression: 'happy',
};

export function makePairKey(idA: string | mongoose.Types.ObjectId, idB: string | mongoose.Types.ObjectId): string {
  const a = String(idA);
  const b = String(idB);
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function sanitizeUserSummary(u: {
  _id?: unknown;
  username?: string;
  name?: string;
  picture?: string;
  bio?: string;
  customAvatar?: ICustomAvatar | null;
}): SafeUserSummary {
  return {
    _id: String(u._id || ''),
    username: u.username || 'user',
    name: u.name || 'Adventurer',
    picture: u.picture || '',
    bio: u.bio || '',
    customAvatar: u.customAvatar || null,
  };
}

export async function getRelationship(
  currentUserId: string | mongoose.Types.ObjectId,
  targetUserId: string | mongoose.Types.ObjectId
): Promise<{ status: RelationshipStatus; friendshipId: string | null }> {
  const me = String(currentUserId);
  const other = String(targetUserId);

  if (me === other) {
    return { status: 'self', friendshipId: null };
  }

  const pairKey = makePairKey(me, other);
  const doc = await Friendship.findOne({ pairKey }).select('_id requester recipient status').lean();

  if (!doc) {
    return { status: 'none', friendshipId: null };
  }

  if (doc.status === 'accepted') {
    return { status: 'friends', friendshipId: String(doc._id) };
  }

  if (String(doc.requester) === me) {
    return { status: 'outgoing_pending', friendshipId: String(doc._id) };
  }

  return { status: 'incoming_pending', friendshipId: String(doc._id) };
}

export async function areFriends(
  userIdA: string | mongoose.Types.ObjectId,
  userIdB: string | mongoose.Types.ObjectId
): Promise<boolean> {
  const pairKey = makePairKey(userIdA, userIdB);
  const exists = await Friendship.exists({ pairKey, status: 'accepted' });
  return Boolean(exists);
}

export async function getAcceptedFriendIds(
  userId: string | mongoose.Types.ObjectId
): Promise<string[]> {
  const id = new mongoose.Types.ObjectId(String(userId));
  const friendships = await Friendship.find({
    status: 'accepted',
    $or: [{ requester: id }, { recipient: id }],
  })
    .select('requester recipient')
    .lean();

  const me = String(userId);
  return friendships.map((f) =>
    String(f.requester) === me ? String(f.recipient) : String(f.requester)
  );
}
