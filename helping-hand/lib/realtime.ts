import type { Interaction } from './avatarInteractions';
import type { SafeUserSummary } from './friendships';

export interface RealtimeMessagePayload {
  _id: string;
  conversationKey: string;
  senderId: string;
  recipientId: string;
  content: string;
  interaction?: Interaction;
  readAt: string | null;
  createdAt: string;
}

export type RealtimeEvent =
  | {
      type: 'connected';
      userId: string;
      onlineUserIds: string[];
      timestamp: string;
    }
  | {
      type: 'presence';
      userId: string;
      online: boolean;
      timestamp: string;
    }
  | {
      type: 'friend:request';
      friendshipId: string;
      fromUser: SafeUserSummary;
      timestamp: string;
    }
  | {
      type: 'friend:accepted';
      friendshipId: string;
      byUser: SafeUserSummary;
      timestamp: string;
    }
  | {
      type: 'friend:updated';
      friendshipId: string;
      status: 'declined' | 'cancelled' | 'removed';
      byUserId: string;
      timestamp: string;
    }
  | {
      type: 'message:new';
      message: RealtimeMessagePayload;
      sender: SafeUserSummary;
      timestamp: string;
    }
  | {
      type: 'message:read';
      conversationKey: string;
      readerId: string;
      readAt: string;
      timestamp: string;
    }
  | {
      type: 'message:deleted';
      conversationKey: string;
      messageId: string;
      byUserId: string;
      timestamp: string;
    }
  | {
      type: 'conversation:cleared';
      conversationKey: string;
      byUserId: string;
      timestamp: string;
    }
  | {
      type: 'typing';
      conversationKey: string;
      senderId: string;
      isTyping: boolean;
      timestamp: string;
    }
  | {
      type: 'notifications:refresh';
      timestamp: string;
    };

type Listener = (event: RealtimeEvent) => void;

interface RealtimeStore {
  listeners: Map<string, Set<Listener>>;
}

declare global {
  var _hhRealtimeStore: RealtimeStore | undefined;
}

function getStore(): RealtimeStore {
  if (!globalThis._hhRealtimeStore) {
    globalThis._hhRealtimeStore = {
      listeners: new Map<string, Set<Listener>>(),
    };
  }
  return globalThis._hhRealtimeStore;
}

/**
 * Subscribe a listener for a specific userId.
 * Returns { unsubscribe, becameOnline } so the SSE route can broadcast presence changes.
 */
export function subscribeUser(
  userId: string,
  listener: Listener
): { unsubscribe: () => boolean; becameOnline: boolean } {
  const store = getStore();
  let set = store.listeners.get(userId);
  const becameOnline = !set || set.size === 0;

  if (!set) {
    set = new Set<Listener>();
    store.listeners.set(userId, set);
  }
  set.add(listener);

  const unsubscribe = () => {
    const current = store.listeners.get(userId);
    if (!current) return false;
    current.delete(listener);
    if (current.size === 0) {
      store.listeners.delete(userId);
      return true; // user went completely offline across all tabs
    }
    return false;
  };

  return { unsubscribe, becameOnline };
}

export function emitToUser(userId: string, event: RealtimeEvent): void {
  const store = getStore();
  const set = store.listeners.get(userId);
  if (!set || set.size === 0) return;

  for (const listener of set) {
    try {
      listener(event);
    } catch {
      // Ignore closed stream listener errors; abort handler will clean up.
    }
  }
}

export function emitToUsers(userIds: string[], event: RealtimeEvent): void {
  const unique = new Set(userIds);
  for (const id of unique) {
    emitToUser(id, event);
  }
}

export function isUserOnline(userId: string): boolean {
  const set = getStore().listeners.get(userId);
  return Boolean(set && set.size > 0);
}

export function getOnlineUserIds(filterIds?: string[]): string[] {
  const store = getStore();
  if (!filterIds) {
    return Array.from(store.listeners.keys());
  }
  return filterIds.filter((id) => {
    const set = store.listeners.get(id);
    return Boolean(set && set.size > 0);
  });
}
