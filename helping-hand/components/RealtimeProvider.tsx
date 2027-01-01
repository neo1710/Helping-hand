'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useFeedback } from './Feedback';
import { useUser } from '@auth0/nextjs-auth0/client';
import type { AvatarConfig } from './Avatar';
import type { RealtimeEvent } from '@/lib/realtime';

type EventHandler = (event: RealtimeEvent) => void;

interface RealtimeContextValue {
  isConnected: boolean;
  currentDbUserId: string;
  currentUserAvatar: AvatarConfig | null;
  setCurrentUserAvatar: (avatar: AvatarConfig | null) => void;
  onlineUserIds: Set<string>;
  pendingGoalNotificationsCount: number;
  pendingFriendRequestsCount: number;
  unreadMessagesCount: number;
  refreshCounts: () => Promise<void>;
  setActiveChatFriendId: (friendId: string | null) => void;
  subscribe: (handler: EventHandler) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useUser();

  const [isConnected, setIsConnected] = useState(false);
  const [currentDbUserId, setCurrentDbUserId] = useState('');
  const [currentUserAvatar, setCurrentUserAvatar] = useState<AvatarConfig | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());
  const [pendingGoalNotificationsCount, setPendingGoalNotificationsCount] = useState(0);
  const [pendingFriendRequestsCount, setPendingFriendRequestsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const { pushToast } = useFeedback();

  const handlersRef = useRef<Set<EventHandler>>(new Set());
  const activeChatFriendIdRef = useRef<string | null>(null);
  const currentDbUserIdRef = useRef('');

  useEffect(() => {
    currentDbUserIdRef.current = currentDbUserId;
  }, [currentDbUserId]);

  const refreshCounts = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.currentUserId) {
        const uid = String(data.currentUserId);
        currentDbUserIdRef.current = uid;
        setCurrentDbUserId(uid);
      }
      if (typeof data.pendingActionCount === 'number') {
        setPendingGoalNotificationsCount(data.pendingActionCount);
      }
      if (typeof data.pendingFriendRequestsCount === 'number') {
        setPendingFriendRequestsCount(data.pendingFriendRequestsCount);
      }
      if (typeof data.unreadMessagesCount === 'number') {
        setUnreadMessagesCount(data.unreadMessagesCount);
      }
    } catch {
      // ignore transient network failures
    }
  }, []);

  // Load initial counts + user's saved 3D avatar config when signed in
  useEffect(() => {
    if (isLoading || !user) {
      return;
    }
    let active = true;

    fetch('/api/notifications')
      .then(async (res) => {
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;
        if (data.currentUserId) setCurrentDbUserId(String(data.currentUserId));
        if (typeof data.pendingActionCount === 'number') {
          setPendingGoalNotificationsCount(data.pendingActionCount);
        }
        if (typeof data.pendingFriendRequestsCount === 'number') {
          setPendingFriendRequestsCount(data.pendingFriendRequestsCount);
        }
        if (typeof data.unreadMessagesCount === 'number') {
          setUnreadMessagesCount(data.unreadMessagesCount);
        }
      })
      .catch(() => {});

    fetch('/api/user/avatar')
      .then(async (res) => {
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active || !data.customAvatar) return;
        setCurrentUserAvatar(data.customAvatar as AvatarConfig);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user, isLoading]);

  // Open SSE connection for live updates with explicit reconnect on close/visibility
  useEffect(() => {
    if (isLoading || !user) {
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 1500;

    const connect = () => {
      if (disposed) return;
      if (source) {
        source.close();
        source = null;
      }

      const es = new EventSource('/api/events', { withCredentials: true });
      source = es;

      es.onopen = () => {
        retryDelay = 1500;
        setIsConnected(true);
      };

      es.onmessage = (evt) => {
        if (!evt.data) return;
        let event: RealtimeEvent;
        try {
          event = JSON.parse(evt.data) as RealtimeEvent;
        } catch {
          return;
        }

        if (event.type === 'connected') {
          setIsConnected(true);
          currentDbUserIdRef.current = event.userId;
          setCurrentDbUserId(event.userId);
          setOnlineUserIds(new Set(event.onlineUserIds));
          refreshCounts();
        } else if (event.type === 'presence') {
          setOnlineUserIds((prev) => {
            const next = new Set(prev);
            if (event.online) next.add(event.userId);
            else next.delete(event.userId);
            return next;
          });
        } else if (event.type === 'friend:request') {
          refreshCounts();
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
          if (currentPath !== '/friends') {
            pushToast({
              kind: 'friend_request',
              title: `${event.fromUser.name} sent a friend request`,
              body: `@${event.fromUser.username} wants to connect with you.`,
              href: '/friends?tab=requests',
              avatar: event.fromUser.customAvatar,
            });
          }
        } else if (event.type === 'friend:accepted') {
          refreshCounts();
          pushToast({
            kind: 'friend_accepted',
            title: `${event.byUser.name} accepted your request!`,
            body: `You can now chat with @${event.byUser.username} in real time.`,
            href: `/friends?tab=messages&friend=${encodeURIComponent(event.byUser._id)}`,
            avatar: event.byUser.customAvatar,
          });
        } else if (event.type === 'friend:updated') {
          refreshCounts();
        } else if (event.type === 'message:new') {
          const isIncoming = event.message.senderId !== currentDbUserIdRef.current;
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
          const isViewingThisChat =
            currentPath === '/friends' &&
            activeChatFriendIdRef.current === event.message.senderId;

          if (isIncoming && !isViewingThisChat) {
            refreshCounts();
            pushToast({
              kind: 'message',
              title: event.sender.name,
              body:
                event.message.content.length > 90
                  ? `${event.message.content.slice(0, 90)}…`
                  : event.message.content,
              href: `/friends?tab=messages&friend=${encodeURIComponent(event.message.senderId)}`,
              avatar: event.sender.customAvatar,
            });
          }
        } else if (event.type === 'notifications:refresh') {
          refreshCounts();
        }

        // Broadcast to all subscribed page listeners
        for (const cb of handlersRef.current) {
          try {
            cb(event);
          } catch {
            // ignore subscriber error
          }
        }
      };

      es.onerror = () => {
        setIsConnected(false);
        // If browser permanently closed the stream (e.g. dev HMR / 502 / restart), reconnect manually
        if (es.readyState === EventSource.CLOSED && !disposed) {
          if (reconnectTimer) clearTimeout(reconnectTimer);
          const delay = retryDelay;
          retryDelay = Math.min(retryDelay * 1.5, 10000);
          reconnectTimer = setTimeout(connect, delay);
        }
      };
    };

    const handleReconnectOnWake = () => {
      if (document.visibilityState === 'visible') {
        refreshCounts();
        if (!source || source.readyState === EventSource.CLOSED) {
          retryDelay = 1500;
          connect();
        }
      }
    };

    connect();
    document.addEventListener('visibilitychange', handleReconnectOnWake);
    window.addEventListener('focus', handleReconnectOnWake);
    window.addEventListener('online', handleReconnectOnWake);

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      document.removeEventListener('visibilitychange', handleReconnectOnWake);
      window.removeEventListener('focus', handleReconnectOnWake);
      window.removeEventListener('online', handleReconnectOnWake);
      source?.close();
      setIsConnected(false);
    };
  }, [user, isLoading, refreshCounts, pushToast]);

  const subscribe = useCallback((handler: EventHandler) => {
    handlersRef.current.add(handler);
    return () => {
      handlersRef.current.delete(handler);
    };
  }, []);

  const setActiveChatFriendId = useCallback((friendId: string | null) => {
    activeChatFriendIdRef.current = friendId;
  }, []);

  const signedIn = Boolean(user);

  return (
    <RealtimeContext.Provider
      value={{
        isConnected: signedIn && isConnected,
        currentDbUserId: signedIn ? currentDbUserId : '',
        currentUserAvatar: signedIn ? currentUserAvatar : null,
        setCurrentUserAvatar,
        onlineUserIds: signedIn ? onlineUserIds : new Set<string>(),
        pendingGoalNotificationsCount: signedIn ? pendingGoalNotificationsCount : 0,
        pendingFriendRequestsCount: signedIn ? pendingFriendRequestsCount : 0,
        unreadMessagesCount: signedIn ? unreadMessagesCount : 0,
        refreshCounts,
        setActiveChatFriendId,
        subscribe,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime must be used inside RealtimeProvider');
  }
  return ctx;
}
