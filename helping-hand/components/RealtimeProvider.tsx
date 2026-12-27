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
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMessageCircle, FiUserPlus, FiUserCheck, FiX } from 'react-icons/fi';
import Avatar, { type AvatarConfig } from './Avatar';
import type { RealtimeEvent } from '@/lib/realtime';

type EventHandler = (event: RealtimeEvent) => void;

interface ToastItem {
  id: string;
  kind: 'friend_request' | 'friend_accepted' | 'message';
  title: string;
  body: string;
  href: string;
  avatar?: Partial<AvatarConfig> | null;
}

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
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const handlersRef = useRef<Set<EventHandler>>(new Set());
  const activeChatFriendIdRef = useRef<string | null>(null);
  const currentDbUserIdRef = useRef('');

  useEffect(() => {
    currentDbUserIdRef.current = currentDbUserId;
  }, [currentDbUserId]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 3));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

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

      {/* Floating live notification toasts */}
      <div
        aria-live="polite"
        style={{
          position: 'fixed',
          bottom: 20,
          right: 20,
          zIndex: 1800,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxWidth: 'min(360px, calc(100vw - 32px))',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              style={{
                pointerEvents: 'auto',
                background: 'var(--surface-glass)',
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
                border: '1px solid var(--brand-border)',
                borderRadius: 16,
                padding: '12px 14px',
                boxShadow: '0 14px 36px rgba(2, 10, 14, 0.5)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Link
                href={toast.href}
                onClick={() => dismissToast(toast.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  textDecoration: 'none',
                  color: 'inherit',
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  {toast.avatar ? (
                    <Avatar config={toast.avatar} size={40} glow />
                  ) : (
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        background: 'var(--brand-soft)',
                        color: 'var(--brand)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {toast.kind === 'message' ? (
                        <FiMessageCircle />
                      ) : toast.kind === 'friend_accepted' ? (
                        <FiUserCheck />
                      ) : (
                        <FiUserPlus />
                      )}
                    </div>
                  )}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 800,
                      color: 'var(--ink)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {toast.title}
                  </div>
                  <div
                    style={{
                      fontSize: 12.5,
                      color: 'var(--ink-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      marginTop: 2,
                    }}
                  >
                    {toast.body}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--ink-muted)',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'flex',
                  flexShrink: 0,
                }}
              >
                <FiX style={{ fontSize: 15 }} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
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
