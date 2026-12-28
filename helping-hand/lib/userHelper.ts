import { NextResponse } from 'next/server';
import { unstable_rethrow } from 'next/navigation';
import connectDB from './mongodb';
import User, { IUser } from './models/User';
import { auth0 } from './auth0';

export function isNextPrerenderError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const digest = (err as { digest?: unknown }).digest;
  return (
    digest === 'HANGING_PROMISE_REJECTION' ||
    digest === 'DYNAMIC_SERVER_USAGE' ||
    digest === 'BAILOUT_TO_CLIENT_SIDE_RENDERING'
  );
}

export function rethrowIfNextInternalError(err: unknown): void {
  unstable_rethrow(err);
  if (isNextPrerenderError(err)) {
    throw err;
  }
}

export class AuthRequiredError extends Error {
  readonly status = 401;
  constructor(message = 'Please sign in to continue.') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export function isAuthError(err: unknown): err is AuthRequiredError {
  return err instanceof AuthRequiredError || (err instanceof Error && err.name === 'AuthRequiredError');
}

export function handleApiAuthError(err: unknown, fallbackMessage: string) {
  rethrowIfNextInternalError(err);
  if (isAuthError(err)) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function generateUniqueUsername(candidate: string): Promise<string> {
  let clean = candidate
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18);

  if (clean.length < 3) {
    clean = `user_${Math.floor(1000 + Math.random() * 9000)}`;
  }

  let username = clean;
  let counter = 1;

  while (await User.exists({ username })) {
    const suffix = `${counter++}`;
    username = `${clean.slice(0, 20 - suffix.length)}_${suffix}`;
  }

  return username;
}

/**
 * Returns the logged-in user (creating a MongoDB profile on first login),
 * or null if the visitor is not signed in. Use for public read-only routes.
 */
export async function getOptionalCurrentUser(): Promise<IUser | null> {
  let session;
  try {
    session = await auth0.getSession();
  } catch (err) {
    rethrowIfNextInternalError(err);
    console.warn('Auth0 getSession error in getOptionalCurrentUser:', err);
    return null;
  }

  if (!session?.user?.sub) {
    return null;
  }

  await connectDB();

  const auth0Id = session.user.sub;
  const email = session.user.email || '';
  const name = session.user.name || session.user.nickname || 'Adventurer';
  const picture = session.user.picture || '';
  const nickname = session.user.nickname || '';

  let user = await User.findOne({ auth0Id });

  if (!user) {
    const baseCandidate = nickname || email.split('@')[0] || name;
    const username = await generateUniqueUsername(baseCandidate);

    user = await User.create({
      auth0Id,
      username,
      name,
      email,
      picture,
      bio: 'Ready to conquer goals and milestones!',
    });
  }

  return user;
}

/**
 * Strictly requires an authenticated Auth0 session.
 * Throws AuthRequiredError (HTTP 401) when called without signing in.
 */
export async function getOrCreateCurrentUser(): Promise<IUser> {
  const user = await getOptionalCurrentUser();
  if (!user) {
    throw new AuthRequiredError('Please sign in to continue.');
  }
  return user;
}
