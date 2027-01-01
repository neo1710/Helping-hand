'use client';

import { interactions, type Interaction } from '@/lib/avatarInteractions';
import { useFeedback } from '@/components/Feedback';
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUser } from '@auth0/nextjs-auth0/client';
import { motion } from 'framer-motion';
import {
  FiMessageCircle,
  FiUsers,
  FiUserPlus,
  FiSearch,
  FiSend,
  FiPlayCircle,
  FiCheck,
  FiCheckCircle,
  FiX,
  FiUserCheck,
  FiUserX,
  FiBox,
  FiExternalLink,
  FiArrowLeft,
  FiClock,
  FiWifi,
  FiWifiOff,
  FiTrash2,
  FiRefreshCw,
} from 'react-icons/fi';
import Avatar, { type AvatarConfig } from '@/components/Avatar';
import Avatar3DModal, {
  resolveAvatarConfig,
  type Avatar3DModalTarget,
} from '@/components/Avatar3DModal';
import {
  Canvas3DSkeleton,
  ChatMessagesSkeleton,
  FriendsPageSkeleton,
} from '@/components/Skeleton';
import { SignInPrompt } from '@/components/AuthGate';
import { useRealtime } from '@/components/RealtimeProvider';
import type { SafeUserSummary, RelationshipStatus } from '@/lib/friendships';
import type { RealtimeMessagePayload } from '@/lib/realtime';

const AvatarDuo = dynamic(() => import('@/components/AvatarDuo'), { ssr: false });

const Avatar3DCanvas = dynamic(() => import('@/components/Avatar3DCanvas'), {
  ssr: false,
  loading: () => (
    <Canvas3DSkeleton height="100%" borderRadius={20} label="Loading 3D companion..." />
  ),
});

interface FriendListItem {
  friendshipId: string;
  acceptedAt: string | null;
  user: SafeUserSummary;
  online: boolean;
  unreadCount: number;
  conversationKey: string;
  lastMessage: {
    _id: string;
    content: string;
    senderId: string;
    createdAt: string;
    readAt: string | null;
  } | null;
}

interface PendingRequestItem {
  friendshipId: string;
  createdAt: string;
  user: SafeUserSummary;
  online?: boolean;
}

interface SearchUserItem extends SafeUserSummary {
  friendshipStatus: RelationshipStatus;
  friendshipId: string | null;
  online: boolean;
}

type TabKey = 'messages' | 'friends' | 'requests' | 'find';

const QUICK_CHEERS = ['👋', '🔥', '💪', '🎉', '🚀', '❤️'];
const EMPTY_MESSAGES: RealtimeMessagePayload[] = [];

function sortFriendsByRecent(list: FriendListItem[]): FriendListItem[] {
  return [...list].sort((a, b) => {
    const at = a.lastMessage
      ? new Date(a.lastMessage.createdAt).getTime()
      : a.acceptedAt
      ? new Date(a.acceptedAt).getTime()
      : 0;
    const bt = b.lastMessage
      ? new Date(b.lastMessage.createdAt).getTime()
      : b.acceptedAt
      ? new Date(b.acceptedAt).getTime()
      : 0;
    return bt - at;
  });
}

function mergeServerMessages(
  prev: RealtimeMessagePayload[] | undefined,
  serverMessages: RealtimeMessagePayload[]
): { next: RealtimeMessagePayload[]; changed: boolean } {
  const prevList = prev ?? [];
  const pendingOptimistic = prevList.filter((m) => m._id.startsWith('temp-'));

  // Deduplicate server messages by _id while preserving order
  const seen = new Set<string>();
  const dedupedServer: RealtimeMessagePayload[] = [];
  for (const m of serverMessages) {
    if (!m?._id || seen.has(m._id)) continue;
    seen.add(m._id);
    dedupedServer.push(m);
  }

  // Keep any in-flight optimistic messages so polls never make them flicker away
  const next = pendingOptimistic.length > 0 ? [...dedupedServer, ...pendingOptimistic] : dedupedServer;

  const identical =
    prev !== undefined &&
    prevList.length === next.length &&
    prevList.every(
      (m, i) =>
        m._id === next[i]._id &&
        m.readAt === next[i].readAt &&
        m.interaction === next[i].interaction &&
        m.content === next[i].content
    );

  return { next: identical ? prevList : next, changed: !identical };
}

function formatShortTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatMessageTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function FriendsContent() {
  const { showToast, confirmAction } = useFeedback();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading } = useUser();
  const {
    isConnected,
    currentDbUserId,
    currentUserAvatar,
    onlineUserIds,
    refreshCounts,
    setActiveChatFriendId,
    subscribe,
  } = useRealtime();

  const initialTab = (searchParams.get('tab') as TabKey) || 'messages';
  const initialFriendId = searchParams.get('friend') || '';

  const [activeTab, setActiveTab] = useState<TabKey>(
    ['messages', 'friends', 'requests', 'find'].includes(initialTab)
      ? initialTab
      : 'messages'
  );
  const [loading, setLoading] = useState(true);
  const [friendsLoadError, setFriendsLoadError] = useState('');
  const [friends, setFriends] = useState<FriendListItem[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<PendingRequestItem[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<PendingRequestItem[]>([]);
  const [mySummary, setMySummary] = useState<SafeUserSummary | null>(null);
  const [apiUserId, setApiUserId] = useState('');

  // Active chat state (per-friend cache + derived loading state so messages can NEVER get stuck loading)
  const [selectedFriendId, setSelectedFriendId] = useState<string>(initialFriendId);
  const [messagesByFriend, setMessagesByFriend] = useState<Record<string, RealtimeMessagePayload[]>>({});
  const [threadErrors, setThreadErrors] = useState<Record<string, string>>({});
  const [threadRetryTick, setThreadRetryTick] = useState(0);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [clearingChat, setClearingChat] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null);
  const [typingByFriend, setTypingByFriend] = useState<Record<string, boolean>>({});
  const [show3DCompanion, setShow3DCompanion] = useState(true);
  const [duo, setDuo] = useState<{
    friendId: string;
    replay?: { interaction: Interaction; incoming: boolean };
  } | null>(null);
  const [friendWaveSignal, setFriendWaveSignal] = useState(0);
  const [isWide, setIsWide] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Derived message state for the active thread
  const cachedMessages = selectedFriendId ? messagesByFriend[selectedFriendId] : undefined;
  const messages = cachedMessages ?? EMPTY_MESSAGES;
  const activeMessagesError = selectedFriendId ? threadErrors[selectedFriendId] || '' : '';
  const loadingMessages =
    Boolean(selectedFriendId) && cachedMessages === undefined && !activeMessagesError;
  const effectiveMyUserId = currentDbUserId || mySummary?._id || apiUserId;
  const userSub = user?.sub || '';

  // Search state (exact username or email only)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUserItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchHint, setSearchHint] = useState('');
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  // 3D avatar inspect modal
  const [previewTarget, setPreviewTarget] = useState<Avatar3DModalTarget | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);
  const remoteTypingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const selectedFriendIdRef = useRef(selectedFriendId);

  const activeTabRef = useRef<TabKey>(activeTab);
  const friendsRef = useRef<FriendListItem[]>(friends);
  const myUserIdRef = useRef<string>(effectiveMyUserId);
  const activeLoadAbortRef = useRef<AbortController | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);
  const tempSeqRef = useRef<number>(0);
  const prevScrolledFriendRef = useRef<string>('');
  const prevScrolledCountRef = useRef<number>(0);

  useEffect(() => {
    selectedFriendIdRef.current = selectedFriendId;
  }, [selectedFriendId]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);

  useEffect(() => {
    if (effectiveMyUserId) {
      myUserIdRef.current = effectiveMyUserId;
    }
  }, [effectiveMyUserId]);

  // Clean up timers & in-flight requests on unmount
  useEffect(() => {
    const typingTimers = remoteTypingTimersRef.current;
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      Object.values(typingTimers).forEach((t) => clearTimeout(t));
      activeLoadAbortRef.current?.abort();
      pollAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const mqWide = window.matchMedia('(min-width: 1180px)');
    const mqMobile = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      setIsWide(mqWide.matches);
      setIsMobile(mqMobile.matches);
    };
    sync();
    mqWide.addEventListener('change', sync);
    mqMobile.addEventListener('change', sync);
    return () => {
      mqWide.removeEventListener('change', sync);
      mqMobile.removeEventListener('change', sync);
    };
  }, []);

  // Load friends + requests (always no-store to avoid stale caches)
  const fetchFriendsData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setFriendsLoadError('');
    }
    try {
      const res = await fetch('/api/friends', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        if (!silent) {
          const msg = data.error || 'Failed to load friends.';
          setFriendsLoadError(msg);
          showToast(msg, 'error');
        }
        return;
      }
      if (data.currentUserId) {
        const uid = String(data.currentUserId);
        myUserIdRef.current = uid;
        setApiUserId(uid);
      }
      const nextFriends: FriendListItem[] = Array.isArray(data.friends) ? data.friends : [];
      setFriendsLoadError('');
      setFriends(nextFriends);
      setIncomingRequests(Array.isArray(data.incomingRequests) ? data.incomingRequests : []);
      setOutgoingRequests(Array.isArray(data.outgoingRequests) ? data.outgoingRequests : []);
      if (data.currentUser) setMySummary(data.currentUser);
      setSelectedFriendId((prev) => {
        if (prev && nextFriends.some((f) => f.user._id === prev)) {
          return prev;
        }
        return '';
      });
    } catch {
      if (!silent) {
        setFriendsLoadError('Network error loading friends. Please try again.');
        showToast('Network error loading friends.', 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authLoading || !userSub) return;
    let active = true;
    fetch('/api/friends', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          const msg = data.error || 'Failed to load friends.';
          setFriendsLoadError(msg);
          showToast(msg, 'error');
          return;
        }
        if (data.currentUserId) {
          const uid = String(data.currentUserId);
          myUserIdRef.current = uid;
          setApiUserId(uid);
        }
        const nextFriends: FriendListItem[] = Array.isArray(data.friends) ? data.friends : [];
        setFriendsLoadError('');
        setFriends(nextFriends);
        setIncomingRequests(Array.isArray(data.incomingRequests) ? data.incomingRequests : []);
        setOutgoingRequests(Array.isArray(data.outgoingRequests) ? data.outgoingRequests : []);
        if (data.currentUser) setMySummary(data.currentUser);
        setSelectedFriendId((prev) => {
          if (prev && nextFriends.some((f) => f.user._id === prev)) {
            return prev;
          }
          return '';
        });
      })
      .catch(() => {
        if (active) {
          setFriendsLoadError('Network error loading friends. Please try again.');
          showToast('Network error loading friends.', 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, userSub, showToast]);

  // Sync URL query params if user navigates via toast or deep link (deferred to avoid sync setState in effect)
  const paramTab = searchParams.get('tab') as TabKey | null;
  const paramFriend = searchParams.get('friend');
  const prevSearchKeyRef = useRef(`${paramTab || ''}:${paramFriend || ''}`);
  useEffect(() => {
    const nextKey = `${paramTab || ''}:${paramFriend || ''}`;
    if (nextKey === prevSearchKeyRef.current) return;
    prevSearchKeyRef.current = nextKey;
    const id = requestAnimationFrame(() => {
      if (paramTab && ['messages', 'friends', 'requests', 'find'].includes(paramTab)) {
        setActiveTab(paramTab);
      }
      if (paramFriend) {
        setSelectedFriendId(paramFriend);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [paramTab, paramFriend]);

  // Register active chat friend with RealtimeProvider to suppress duplicate toasts
  useEffect(() => {
    if (activeTab === 'messages' && selectedFriendId) {
      setActiveChatFriendId(selectedFriendId);
    } else {
      setActiveChatFriendId(null);
    }
    return () => setActiveChatFriendId(null);
  }, [activeTab, selectedFriendId, setActiveChatFriendId]);

  // Signal mobile full-screen chat so bottom nav tucks away and background doesn't scroll
  useEffect(() => {
    const mobileChatOpen = isMobile && activeTab === 'messages' && Boolean(selectedFriendId);
    const prevOverflow = document.body.style.overflow;
    if (mobileChatOpen) {
      document.body.setAttribute('data-chat-open', 'true');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.removeAttribute('data-chat-open');
    }
    return () => {
      document.body.removeAttribute('data-chat-open');
      if (mobileChatOpen) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [isMobile, activeTab, selectedFriendId]);

  const markThreadRead = useCallback(
    async (friendId: string) => {
      try {
        await fetch(`/api/messages/${encodeURIComponent(friendId)}/read`, { method: 'POST' });
        setFriends((prev) =>
          prev.map((f) => (f.user._id === friendId ? { ...f, unreadCount: 0 } : f))
        );
        refreshCounts();
      } catch {
        // ignore
      }
    },
    [refreshCounts]
  );

  // Silent thread sync to catch up after reconnects, tab switches, or multi-worker deployments
  // Uses its own AbortController so it can NEVER stall or cancel an initial thread load.
  const syncActiveThread = useCallback(
    async (friendId: string) => {
      if (!friendId) return;
      pollAbortRef.current?.abort();
      const controller = new AbortController();
      pollAbortRef.current = controller;

      try {
        const res = await fetch(`/api/messages/${encodeURIComponent(friendId)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (controller.signal.aborted || !res.ok) return;
        const data = await res.json();
        if (controller.signal.aborted || selectedFriendIdRef.current !== friendId) {
          return;
        }
        if (data.currentUserId) {
          const uid = String(data.currentUserId);
          myUserIdRef.current = uid;
          setApiUserId((prev) => (prev === uid ? prev : uid));
        }
        const serverMessages: RealtimeMessagePayload[] = Array.isArray(data.messages)
          ? data.messages
          : [];
        let hasNewIncoming = false;

        setMessagesByFriend((prev) => {
          const existing = prev[friendId];
          const { next, changed } = mergeServerMessages(existing, serverMessages);
          if (!changed) return prev;

          const prevIds = new Set((existing ?? []).map((m) => m._id));
          const myId = myUserIdRef.current;
          for (const sm of serverMessages) {
            if (!prevIds.has(sm._id) && myId && sm.senderId !== myId) {
              hasNewIncoming = true;
            }
          }
          return { ...prev, [friendId]: next };
        });

        setThreadErrors((prev) => {
          if (!prev[friendId]) return prev;
          const next = { ...prev };
          delete next[friendId];
          return next;
        });

        const lastMsg = serverMessages.length > 0 ? serverMessages[serverMessages.length - 1] : null;
        setFriends((prev) =>
          prev.map((f) => {
            if (f.user._id !== friendId) return f;
            const currentLastId = f.lastMessage?._id ?? null;
            const nextLastId = lastMsg?._id ?? null;
            const currentRead = f.lastMessage?.readAt ?? null;
            const nextRead = lastMsg?.readAt ?? null;
            if (currentLastId === nextLastId && currentRead === nextRead) return f;
            return {
              ...f,
              lastMessage: lastMsg
                ? {
                    _id: lastMsg._id,
                    content: lastMsg.content,
                    senderId: lastMsg.senderId,
                    createdAt: lastMsg.createdAt,
                    readAt: lastMsg.readAt,
                  }
                : null,
            };
          })
        );

        if (hasNewIncoming) {
          setFriendWaveSignal((n) => n + 1);
          setTypingByFriend((prev) => ({ ...prev, [friendId]: false }));
          markThreadRead(friendId);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        // ignore transient sync failure
      }
    },
    [markThreadRead]
  );

  // Load selected friend's conversation (always updates cache; never gets stuck loading)
  useEffect(() => {
    if (!userSub || !selectedFriendId || activeTab !== 'messages') return;

    // Abort any prior active load or background poll so stale data cannot overwrite this switch
    activeLoadAbortRef.current?.abort();
    pollAbortRef.current?.abort();
    const controller = new AbortController();
    activeLoadAbortRef.current = controller;

    fetch(`/api/messages/${encodeURIComponent(selectedFriendId)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (controller.signal.aborted) return;

        if (!res.ok) {
          const msg = data?.error || 'Could not load messages.';
          setMessagesByFriend((prev) => {
            if (prev[selectedFriendId] !== undefined) return prev;
            setThreadErrors((ePrev) => ({ ...ePrev, [selectedFriendId]: msg }));
            return prev;
          });
          return;
        }

        if (data.currentUserId) {
          const uid = String(data.currentUserId);
          myUserIdRef.current = uid;
          setApiUserId((prev) => (prev === uid ? prev : uid));
        }

        const serverMessages: RealtimeMessagePayload[] = Array.isArray(data.messages)
          ? data.messages
          : [];

        setThreadErrors((prev) => {
          if (!prev[selectedFriendId]) return prev;
          const next = { ...prev };
          delete next[selectedFriendId];
          return next;
        });

        setMessagesByFriend((prev) => {
          const { next, changed } = mergeServerMessages(prev[selectedFriendId], serverMessages);
          if (!changed) return prev;
          return { ...prev, [selectedFriendId]: next };
        });

        markThreadRead(selectedFriendId);
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as { name?: string })?.name === 'AbortError') {
          return;
        }
        setMessagesByFriend((prev) => {
          if (prev[selectedFriendId] !== undefined) return prev;
          setThreadErrors((ePrev) => ({
            ...ePrev,
            [selectedFriendId]: 'Network error loading conversation. Please try again.',
          }));
          return prev;
        });
      });

    return () => {
      controller.abort();
    };
  }, [userSub, selectedFriendId, activeTab, markThreadRead, threadRetryTick]);

  // Safety catch-up polling & visibility sync so live chats never miss updates
  useEffect(() => {
    if (!userSub) return;

    const handleWake = () => {
      if (document.visibilityState !== 'visible') return;
      fetchFriendsData(true);
      if (activeTabRef.current === 'messages' && selectedFriendIdRef.current) {
        syncActiveThread(selectedFriendIdRef.current);
      }
    };

    const threadInterval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (activeTabRef.current === 'messages' && selectedFriendIdRef.current) {
        syncActiveThread(selectedFriendIdRef.current);
      }
    }, 4500);

    const friendsInterval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      fetchFriendsData(true);
    }, 12000);

    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('focus', handleWake);

    return () => {
      clearInterval(threadInterval);
      clearInterval(friendsInterval);
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('focus', handleWake);
    };
  }, [userSub, fetchFriendsData, syncActiveThread]);

  // Instant scroll when switching threads or loading first batch; smooth scroll for new live messages
  useEffect(() => {
    if (!messagesEndRef.current || !selectedFriendId) return;
    if (messages.length === 0) return;
    const isSameFriend = prevScrolledFriendRef.current === selectedFriendId;
    const hadPreviousBatch = prevScrolledCountRef.current > 0;
    const behavior: ScrollBehavior = isSameFriend && hadPreviousBatch ? 'smooth' : 'auto';
    messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
    prevScrolledFriendRef.current = selectedFriendId;
    prevScrolledCountRef.current = messages.length;
  }, [messages.length, selectedFriendId]);

  const handleExactUserSearch = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = searchQuery.trim().toLowerCase();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const cleanUsername = trimmed.replace(/^@/, '');
    const isUsername = /^[a-z0-9_]{3,30}$/.test(cleanUsername);

    if (!trimmed) {
      setSearchResults([]);
      setHasSearched(false);
      setSearchHint('Enter an exact @username or email address.');
      return;
    }

    if (!isEmail && !isUsername) {
      setSearchResults([]);
      setHasSearched(false);
      setSearchHint('Please enter a valid @username (3–30 chars: letters, numbers, _) or full email address.');
      return;
    }

    setSearchHint('');
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await fetch(`/api/friends/search?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (res.ok) {
        setSearchResults(data.users || []);
      } else {
        setSearchResults([]);
        setSearchHint(data.error || 'Search failed.');
      }
    } catch {
      setSearchResults([]);
      setSearchHint('Network error while searching.');
    } finally {
      setSearching(false);
    }
  }, [searchQuery]);

  // Subscribe to real-time SSE events
  useEffect(() => {
    if (!userSub) return;
    const unsub = subscribe((event) => {
      if (event.type === 'connected') {
        myUserIdRef.current = event.userId;
        setApiUserId(event.userId);
        fetchFriendsData(true);
        if (activeTabRef.current === 'messages' && selectedFriendIdRef.current) {
          syncActiveThread(selectedFriendIdRef.current);
        }
      } else if (event.type === 'friend:request') {
        fetchFriendsData(true);
        showToast(`${event.fromUser.name} sent you a friend request!`);
      } else if (event.type === 'friend:accepted') {
        fetchFriendsData(true);
        setSearchResults((prev) =>
          prev.map((u) =>
            u._id === event.byUser._id
              ? { ...u, friendshipStatus: 'friends', friendshipId: event.friendshipId }
              : u
          )
        );
      } else if (event.type === 'friend:updated') {
        fetchFriendsData(true);
        if (event.status === 'removed' && event.byUserId === selectedFriendIdRef.current) {
          setSelectedFriendId('');
          setMessagesByFriend((prev) => {
            const next = { ...prev };
            delete next[event.byUserId];
            return next;
          });
        }
      } else if (event.type === 'message:new') {
        const msg = event.message;
        const myId = myUserIdRef.current || currentDbUserId;
        const otherId = myId && msg.senderId === myId ? msg.recipientId : msg.senderId;
        const isFromOther = myId ? msg.senderId !== myId : true;
        const isViewing =
          activeTabRef.current === 'messages' && selectedFriendIdRef.current === otherId;

        setFriends((prev) => {
          const updated = prev.map((f) => {
            if (f.user._id !== otherId) return f;
            return {
              ...f,
              unreadCount: isFromOther && !isViewing ? f.unreadCount + 1 : 0,
              lastMessage: {
                _id: msg._id,
                content: msg.content,
                senderId: msg.senderId,
                createdAt: msg.createdAt,
                readAt: msg.readAt,
              },
            };
          });
          return sortFriendsByRecent(updated);
        });

        // Update cache for this friend whether currently viewing or already cached
        setMessagesByFriend((prev) => {
          const existing = prev[otherId];
          if (!isViewing && existing === undefined) return prev;
          const list = existing ?? [];
          if (list.some((m) => m._id === msg._id)) return prev;
          return { ...prev, [otherId]: [...list, msg] };
        });

        if (isViewing && isFromOther) {
          setFriendWaveSignal((n) => n + 1);
          setTypingByFriend((prev) => ({ ...prev, [otherId]: false }));
          markThreadRead(otherId);
        }
      } else if (event.type === 'message:read') {
        const readerId = event.readerId;
        setMessagesByFriend((prev) => {
          const existing = prev[readerId];
          if (!existing) return prev;
          return {
            ...prev,
            [readerId]: existing.map((m) =>
              m.recipientId === readerId && !m.readAt ? { ...m, readAt: event.readAt } : m
            ),
          };
        });
      } else if (event.type === 'message:deleted') {
        const { conversationKey, messageId } = event;
        const targetFriend = friendsRef.current.find((f) => f.conversationKey === conversationKey);
        if (targetFriend) {
          const targetId = targetFriend.user._id;
          setMessagesByFriend((prev) => {
            const existing = prev[targetId];
            if (!existing) return prev;
            return { ...prev, [targetId]: existing.filter((m) => m._id !== messageId) };
          });
        }
        setFriends((prev) =>
          prev.map((f) =>
            f.conversationKey === conversationKey && f.lastMessage?._id === messageId
              ? { ...f, lastMessage: null }
              : f
          )
        );
        fetchFriendsData(true);
        refreshCounts();
      } else if (event.type === 'conversation:cleared') {
        const { conversationKey } = event;
        const targetFriend = friendsRef.current.find((f) => f.conversationKey === conversationKey);
        if (targetFriend) {
          setMessagesByFriend((prev) => ({ ...prev, [targetFriend.user._id]: [] }));
        }
        setFriends((prev) =>
          prev.map((f) =>
            f.conversationKey === conversationKey
              ? { ...f, lastMessage: null, unreadCount: 0 }
              : f
          )
        );
        refreshCounts();
      } else if (event.type === 'typing') {
        const senderId = event.senderId;
        setTypingByFriend((prev) => ({ ...prev, [senderId]: event.isTyping }));
        if (remoteTypingTimersRef.current[senderId]) {
          clearTimeout(remoteTypingTimersRef.current[senderId]);
        }
        if (event.isTyping) {
          remoteTypingTimersRef.current[senderId] = setTimeout(() => {
            setTypingByFriend((prev) => ({ ...prev, [senderId]: false }));
          }, 4000);
        }
      }
    });

    return () => {
      unsub();
    };
  }, [userSub, subscribe, fetchFriendsData, syncActiveThread, showToast, currentDbUserId, markThreadRead, refreshCounts]);

  const setBusy = (key: string, value: boolean) => {
    setBusyIds((prev) => ({ ...prev, [key]: value }));
  };

  const handleSendFriendRequest = async (targetUserId: string, username: string) => {
    setBusy(targetUserId, true);
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not send request.', 'error');
        return;
      }
      showToast(data.message || `Request sent to @${username}!`);
      setSearchResults((prev) =>
        prev.map((u) =>
          u._id === targetUserId
            ? { ...u, friendshipStatus: data.status, friendshipId: data.friendshipId }
            : u
        )
      );
      await fetchFriendsData(true);
      refreshCounts();
    } catch {
      showToast('Network error sending request.', 'error');
    } finally {
      setBusy(targetUserId, false);
    }
  };

  const handleFriendshipAction = async (
    friendshipId: string,
    action: 'accept' | 'decline' | 'cancel' | 'remove',
    targetUserId?: string
  ) => {
    if (action === 'remove' && !(await confirmAction('Remove friend', 'Your chat history will be available if you reconnect later.'))) {
      return;
    }
    setBusy(friendshipId, true);
    try {
      const res = await fetch(`/api/friends/${encodeURIComponent(friendshipId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Action failed.', 'error');
        return;
      }
      showToast(data.message || 'Updated.');
      if (targetUserId) {
        setSearchResults((prev) =>
          prev.map((u) =>
            u._id === targetUserId
              ? {
                  ...u,
                  friendshipStatus: action === 'accept' ? 'friends' : 'none',
                  friendshipId: action === 'accept' ? friendshipId : null,
                }
              : u
          )
        );
      }
      if (action === 'remove' && selectedFriendId === targetUserId) {
        setSelectedFriendId('');
        setMessagesByFriend((prev) => {
          const next = { ...prev };
          delete next[targetUserId];
          return next;
        });
      }
      await fetchFriendsData(true);
      refreshCounts();
    } catch {
      showToast('Network error updating friendship.', 'error');
    } finally {
      setBusy(friendshipId, false);
    }
  };

  const sendTypingStatus = useCallback((friendId: string, isTyping: boolean) => {
    fetch('/api/messages/typing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ friendId, isTyping }),
    }).catch(() => {});
  }, []);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!selectedFriendId) return;
    const now = Date.now();
    if (val.trim().length > 0 && now - lastTypingSentRef.current > 1800) {
      lastTypingSentRef.current = now;
      sendTypingStatus(selectedFriendId, true);
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      sendTypingStatus(selectedFriendId, false);
    }, 2200);
  };

  const handleSendMessage = async (textOverride?: string, interaction?: Interaction) => {
    const content = (textOverride ?? draft).trim();
    const friendId = selectedFriendId;
    if (!content || !friendId || sending) return;

    // Abort any in-flight poll so it can't overwrite the optimistic message
    pollAbortRef.current?.abort();

    tempSeqRef.current += 1;
    const tempId = `temp-${tempSeqRef.current}`;
    const nowIso = new Date().toISOString();
    const senderId = effectiveMyUserId;
    const conversation = friendsRef.current.find(f => f.user._id === friendId);
    const previousLast = conversation?.lastMessage ?? null;
    const optimisticMsg: RealtimeMessagePayload = {
      _id: tempId,
      conversationKey: conversation?.conversationKey || '',
      senderId,
      recipientId: friendId,
      content,
      interaction,
      readAt: null,
      createdAt: nowIso,
    };

    setSending(true);
    if (!textOverride) setDraft('');
    sendTypingStatus(friendId, false);

    setMessagesByFriend((prev) => ({
      ...prev,
      [friendId]: [...(prev[friendId] ?? []), optimisticMsg],
    }));

    setFriends((prev) =>
      sortFriendsByRecent(
        prev.map((f) =>
          f.user._id === friendId
            ? {
                ...f,
                lastMessage: {
                  _id: tempId,
                  content,
                  senderId,
                  createdAt: nowIso,
                  readAt: null,
                },
              }
            : f
        )
      )
    );

    try {
      const res = await fetch(`/api/messages/${encodeURIComponent(friendId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, interaction }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send message.');
      }
      const saved: RealtimeMessagePayload = data.message;
      setMessagesByFriend((prev) => {
        const current = prev[friendId] ?? [];
        const withoutTemp = current.filter((m) => m._id !== tempId);
        if (withoutTemp.some((m) => m._id === saved._id)) {
          return { ...prev, [friendId]: withoutTemp };
        }
        return { ...prev, [friendId]: [...withoutTemp, saved] };
      });
      setFriends((prev) =>
        sortFriendsByRecent(
          prev.map((f) =>
            f.user._id === friendId
              ? {
                  ...f,
                  lastMessage: {
                    _id: saved._id,
                    content: saved.content,
                    senderId: saved.senderId,
                    createdAt: saved.createdAt,
                    readAt: null,
                  },
                }
              : f
          )
        )
      );
    } catch (error) {
      showToast(error instanceof TypeError || !(error instanceof Error) ? 'Network error sending message.' : error.message, 'error');
      setFriends(prev => sortFriendsByRecent(prev.map(f =>
        f.lastMessage?._id === tempId ? { ...f, lastMessage: previousLast } : f
      )));
      setMessagesByFriend((prev) => ({
        ...prev,
        [friendId]: (prev[friendId] ?? []).filter((m) => m._id !== tempId),
      }));
      if (!textOverride) setDraft(content);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    const friendId = selectedFriendId;
    if (!friendId || deletingMessageId || messageId.startsWith('temp-')) return;
    if (!(await confirmAction('Delete message', 'This permanently removes the message for both of you.'))) return;

    pollAbortRef.current?.abort();
    setDeletingMessageId(messageId);
    try {
      const res = await fetch(
        `/api/messages/${encodeURIComponent(friendId)}/${encodeURIComponent(messageId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not delete message.', 'error');
        return;
      }
      const nextList = (messagesByFriend[friendId] ?? []).filter((m) => m._id !== messageId);
      const newLast = nextList.length > 0 ? nextList[nextList.length - 1] : null;
      setMessagesByFriend((prev) => ({
        ...prev,
        [friendId]: (prev[friendId] ?? []).filter((m) => m._id !== messageId),
      }));
      setFriends((fPrev) =>
        fPrev.map((f) =>
          f.user._id === friendId
            ? {
                ...f,
                lastMessage: newLast
                  ? {
                      _id: newLast._id,
                      content: newLast.content,
                      senderId: newLast.senderId,
                      createdAt: newLast.createdAt,
                      readAt: newLast.readAt,
                    }
                  : null,
              }
            : f
        )
      );
      refreshCounts();
      showToast('Message deleted permanently.');
    } catch {
      showToast('Network error deleting message.', 'error');
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleClearConversation = async () => {
    if (!selectedFriend || clearingChat) return;
    if (!(await confirmAction('Clear chat',
      'All messages with ' + selectedFriend.user.name + ' will be permanently deleted for both of you.'
    ))) return;

    const friendId = selectedFriend.user._id;
    pollAbortRef.current?.abort();
    setClearingChat(true);
    try {
      const res = await fetch(`/api/messages/${encodeURIComponent(friendId)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not clear conversation.', 'error');
        return;
      }
      setMessagesByFriend((prev) => ({ ...prev, [friendId]: [] }));
      setFriends((prev) =>
        prev.map((f) =>
          f.user._id === friendId ? { ...f, lastMessage: null, unreadCount: 0 } : f
        )
      );
      refreshCounts();
      showToast(
        typeof data.deletedCount === 'number'
          ? `Cleared ${data.deletedCount} message${data.deletedCount === 1 ? '' : 's'}.`
          : 'Conversation cleared.'
      );
    } catch {
      showToast('Network error clearing conversation.', 'error');
    } finally {
      setClearingChat(false);
    }
  };

  const openChatWithFriend = (friendId: string) => {
    setSelectedFriendId(friendId);
    setActiveTab('messages');
    router.replace(`/friends?tab=messages&friend=${encodeURIComponent(friendId)}`, {
      scroll: false,
    });
  };

  const isOnline = useCallback(
    (userId: string, fallback = false) => onlineUserIds.has(userId) || fallback,
    [onlineUserIds]
  );

  const selectedFriend = friends.find((f) => f.user._id === selectedFriendId) || null;
  const totalUnread = friends.reduce((acc, f) => acc + (f.unreadCount || 0), 0);

  const myAvatarCfg: AvatarConfig = resolveAvatarConfig(
    currentUserAvatar || mySummary?.customAvatar,
    mySummary?.name || user?.name || 'You'
  );

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent' }}>
                <FriendsPageSkeleton />
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent' }}>
                <div style={{ padding: '0 16px' }}>
          <SignInPrompt
            title="Sign in to connect with friends"
            description="Send friend requests, interact with live real-time messages, and explore each other's 3D avatars."
            returnTo="/friends"
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      
      <main
        className="hh-page-main"
        style={{
          maxWidth: 1440,
          padding:
            isMobile && activeTab === 'messages' && Boolean(selectedFriend)
              ? '0px'
              : undefined,
        }}
      >
        {/* Header (hidden during full-screen mobile 1:1 chat) */}
        {!(isMobile && activeTab === 'messages' && Boolean(selectedFriend)) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 'clamp(14px, 2.2vw, 20px)',
          }}
        >
          <div>
            <h1 className="hh-page-title" style={{ margin: 0 }}>
              Friends & Live Chat
            </h1>
            <p className="hh-page-subtitle" style={{ marginTop: 4 }}>
              Add friends, chat in real time, and let your avatars wave, cheer, or dance together.
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 999,
              background: isConnected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              border: `1px solid ${isConnected ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
              color: isConnected ? '#10b981' : '#f59e0b',
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            {isConnected ? <FiWifi style={{ fontSize: 'var(--text-body)' }} /> : <FiWifiOff style={{ fontSize: 'var(--text-body)' }} />}
            <span>{isConnected ? 'Live Updates Connected' : 'Connecting Live...'}</span>
          </div>
        </div>
        )}

        {/* Navigation Tabs (hidden during full-screen mobile 1:1 chat) */}
        {!(isMobile && activeTab === 'messages' && Boolean(selectedFriend)) && (
        <div className="tabs-scroll" style={{ marginBottom: 18 }}>
          {[
            { id: 'messages' as TabKey, label: 'Messages', icon: FiMessageCircle, badge: totalUnread },
            { id: 'friends' as TabKey, label: `Friends (${friends.length})`, icon: FiUsers, badge: 0 },
            {
              id: 'requests' as TabKey,
              label: 'Requests',
              icon: FiUserPlus,
              badge: incomingRequests.length,
            },
            { id: 'find' as TabKey, label: 'Find Friends', icon: FiSearch, badge: 0 },
          ].map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 18px',
                  borderRadius: 12,
                  border: `1.5px solid ${active ? 'var(--brand)' : 'var(--line)'}`,
                  background: active ? 'var(--brand-soft)' : 'var(--surface)',
                  color: active ? 'var(--brand)' : 'var(--ink-muted)',
                  fontWeight: 700,
                  fontSize: 'var(--text-body)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  minHeight: 44,
                }}
              >
                <Icon style={{ fontSize: 16 }} />
                <span>{label}</span>
                {badge > 0 && (
                  <span
                    style={{
                      background: id === 'requests' ? '#f59e0b' : 'var(--brand)',
                      color: '#fff',
                      padding: '1px 7px',
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="hh-friends-skeleton-grid">
            <div
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 20,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                minHeight: 'min(68vh, 620px)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px' }}>
                <div className="hh-skeleton" style={{ width: 108, height: 13, borderRadius: 6 }} />
                <div className="hh-skeleton" style={{ width: 56, height: 26, borderRadius: 8 }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      padding: '10px 12px',
                      borderRadius: 14,
                      background: i === 0 ? 'var(--brand-soft)' : 'transparent',
                    }}
                  >
                    <div className="hh-skeleton" style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0 }} />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <div className="hh-skeleton" style={{ width: i % 2 === 0 ? '54%' : '42%', height: 13, borderRadius: 6 }} />
                        <div className="hh-skeleton" style={{ width: 34, height: 10, borderRadius: 6 }} />
                      </div>
                      <div className="hh-skeleton" style={{ width: i % 3 === 0 ? '76%' : '62%', height: 11, borderRadius: 6 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div
              className="hh-friends-skeleton-chat"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 20,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                minHeight: 'min(68vh, 620px)',
              }}
            >
              <ChatMessagesSkeleton />
            </div>
          </div>
        )}

        {/* Load error banner with Retry */}
        {!loading && friendsLoadError && (
          <div
            style={{
              marginBottom: 16,
              padding: '12px 16px',
              borderRadius: 14,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#f87171',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            <span>{friendsLoadError}</span>
            <button
              type="button"
              onClick={() => fetchFriendsData(false)}
              style={{
                background: 'rgba(239, 68, 68, 0.18)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                color: '#fca5a5',
                borderRadius: 9,
                padding: '6px 12px',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <FiRefreshCw style={{ fontSize: 13 }} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* ─────────── TAB 1: MESSAGES ─────────── */}
        {!loading && activeTab === 'messages' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile
                ? '1fr'
                : isWide && selectedFriend && show3DCompanion
                ? '300px minmax(0, 1fr) 300px'
                : 'clamp(235px, 32vw, 300px) minmax(0, 1fr)',
              gap: 16,
              minHeight: 'min(72vh, 660px)',
              alignItems: 'stretch',
            }}
          >
            {/* Conversation List */}
            {(!isMobile || !selectedFriend) && (
              <div
                className="friends-list-card"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 20,
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  overflowY: 'auto',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px' }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Conversations
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('find')}
                    style={{
                      background: 'var(--brand-soft)',
                      color: 'var(--brand)',
                      border: 'none',
                      borderRadius: 8,
                      padding: '5px 10px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <FiUserPlus style={{ fontSize: 13 }} />
                    <span>Add</span>
                  </button>
                </div>

                {friends.length === 0 ? (
                  <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13.5 }}>
                    <FiMessageCircle style={{ fontSize: 32, color: 'var(--brand)', marginBottom: 10 }} />
                    <div style={{ fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>No friends yet</div>
                    <p style={{ margin: '0 0 12px', lineHeight: 1.5 }}>
                      Find friends and send a request to unlock live messaging.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('find')}
                      style={{
                        background: 'var(--brand-gradient)',
                        color: '#fff',
                        border: 'none',
                        padding: '9px 16px',
                        borderRadius: 10,
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      Find Friends
                    </button>
                  </div>
                ) : (
                  friends.map((f) => {
                    const active = selectedFriendId === f.user._id;
                    const friendOnline = isOnline(f.user._id, f.online);
                    const isTyping = typingByFriend[f.user._id];
                    return (
                      <button
                        key={f.friendshipId}
                        type="button"
                        onClick={() => openChatWithFriend(f.user._id)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          background: active ? 'var(--brand-soft)' : 'transparent',
                          border: `1px solid ${active ? 'var(--brand-border)' : 'transparent'}`,
                          borderRadius: 14,
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 11,
                          cursor: 'pointer',
                          transition: 'background 0.15s ease',
                        }}
                      >
                        <div style={{ position: 'relative', flexShrink: 0 }}>
                          <Avatar config={resolveAvatarConfig(f.user.customAvatar, f.user.name)} size={44} />
                          <span
                            style={{
                              position: 'absolute',
                              bottom: 1,
                              right: 1,
                              width: 11,
                              height: 11,
                              borderRadius: '50%',
                              background: friendOnline ? '#10b981' : '#64748b',
                              border: '2px solid var(--surface)',
                            }}
                          />
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                fontSize: 'var(--text-body)',
                                fontWeight: 700,
                                color: 'var(--ink)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {f.user.name}
                            </span>
                            {f.lastMessage && (
                              <span style={{ fontSize: 11, color: 'var(--ink-subtle)', flexShrink: 0 }}>
                                {formatShortTime(f.lastMessage.createdAt)}
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span
                              style={{
                                fontSize: 12.5,
                                color: isTyping ? 'var(--brand)' : 'var(--ink-muted)',
                                fontWeight: isTyping ? 700 : 400,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {isTyping
                                ? 'Typing...'
                                : f.lastMessage
                                ? `${f.lastMessage.senderId === effectiveMyUserId ? 'You: ' : ''}${f.lastMessage.content}`
                                : `@${f.user.username} · Say hi!`}
                            </span>
                            {f.unreadCount > 0 && (
                              <span
                                style={{
                                  background: 'var(--brand)',
                                  color: '#fff',
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  padding: '1px 7px',
                                  flexShrink: 0,
                                }}
                              >
                                {f.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* Active Chat Window OR Welcome 3D Companion Stage */}
            {(!isMobile || Boolean(selectedFriend)) && (
              <motion.div
                key={isMobile && selectedFriend ? `mobile-chat-${selectedFriend.user._id}` : 'desktop-chat'}
                initial={isMobile && selectedFriend ? { x: '100%', opacity: 0.7 } : false}
                animate={{ x: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 440, damping: 38, mass: 0.78 }}
                className={isMobile && selectedFriend ? 'friends-mobile-fullscreen' : 'friends-shell-card'}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                {!selectedFriend ? (
                  <div
                    style={{
                      flex: 1,
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: 20,
                      padding: 24,
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ height: 340, borderRadius: 20, overflow: 'hidden' }}>
                      <Avatar3DCanvas
                        config={myAvatarCfg}
                        compact
                        badgeLabel={myAvatarCfg.name || 'MY 3D AVATAR'}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <h2 style={{ fontSize: 'var(--text-h2)', fontWeight: 800, color: 'var(--ink)', margin: 0 }}>
                        {friends.length > 0 ? 'Pick a friend to chat' : 'Meet your 3D Companion'}
                      </h2>
                      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)', lineHeight: 1.55, margin: 0 }}>
                        {friends.length > 0
                          ? 'Select a conversation on the left to message live. Your friend’s 3D companion appears right alongside your chat and waves when they reply!'
                          : 'Send friend requests to other goal-setters to chat live, cheer each other on, and see their custom 3D heroes.'}
                      </p>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setActiveTab('find')}
                          style={{
                            background: 'var(--brand-gradient)',
                            color: '#fff',
                            border: 'none',
                            padding: '10px 18px',
                            borderRadius: 11,
                            fontWeight: 700,
                            fontSize: 13.5,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <FiUserPlus />
                          <span>Find Friends</span>
                        </button>
                        <Link
                          href="/avatar"
                          style={{
                            background: 'var(--surface-raised)',
                            border: '1px solid var(--line)',
                            color: 'var(--ink)',
                            textDecoration: 'none',
                            padding: '10px 16px',
                            borderRadius: 11,
                            fontWeight: 700,
                            fontSize: 13.5,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <FiBox />
                          <span>Customize 3D Avatar</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Chat Header */}
                    <div className="friends-chat-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 10, flex: 1, minWidth: 0, overflow: 'hidden' }}>
                        {isMobile && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFriendId('');
                              router.replace('/friends?tab=messages', { scroll: false });
                            }}
                            aria-label="Back to conversations"
                            style={{
                              background: 'var(--surface-raised)',
                              border: '1px solid var(--line)',
                              borderRadius: 10,
                              color: 'var(--ink)',
                              cursor: 'pointer',
                              width: 34,
                              height: 34,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <FiArrowLeft style={{ fontSize: 16 }} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewTarget({
                              userId: selectedFriend.user._id,
                              username: selectedFriend.user.username,
                              name: selectedFriend.user.name,
                              bio: selectedFriend.user.bio,
                              online: isOnline(selectedFriend.user._id, selectedFriend.online),
                              isFriend: true,
                              customAvatar: selectedFriend.user.customAvatar,
                            })
                          }
                          title="Inspect 3D avatar"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            position: 'relative',
                            flexShrink: 0,
                            display: 'inline-flex',
                          }}
                        >
                          <Avatar
                            config={resolveAvatarConfig(
                              selectedFriend.user.customAvatar,
                              selectedFriend.user.name
                            )}
                            size={isMobile ? 34 : 40}
                            glow={isOnline(selectedFriend.user._id, selectedFriend.online)}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              right: 0,
                              width: 9,
                              height: 9,
                              borderRadius: '50%',
                              background: isOnline(selectedFriend.user._id, selectedFriend.online)
                                ? '#10b981'
                                : '#64748b',
                              border: '2px solid var(--surface-raised)',
                            }}
                          />
                        </button>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: 'var(--text-body)',
                              fontWeight: 800,
                              color: 'var(--ink)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              lineHeight: 1.25,
                            }}
                          >
                            {selectedFriend.user.name}
                          </div>
                          <div
                            style={{
                              fontSize: 'var(--text-xs)',
                              color: typingByFriend[selectedFriend.user._id]
                                ? 'var(--brand)'
                                : isOnline(selectedFriend.user._id, selectedFriend.online)
                                ? '#10b981'
                                : 'var(--ink-muted)',
                              fontWeight: 600,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              lineHeight: 1.25,
                            }}
                          >
                            {typingByFriend[selectedFriend.user._id]
                              ? 'Typing...'
                              : isOnline(selectedFriend.user._id, selectedFriend.online)
                              ? 'Online now'
                              : `@${selectedFriend.user.username}`}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {isWide && (
                          <button
                            type="button"
                            onClick={() => setShow3DCompanion((s) => !s)}
                            style={{
                              background: show3DCompanion ? 'var(--brand-soft)' : 'var(--surface)',
                              color: show3DCompanion ? 'var(--brand)' : 'var(--ink)',
                              border: '1px solid var(--line)',
                              borderRadius: 10,
                              padding: '7px 11px',
                              fontSize: 'var(--text-xs)',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              flexShrink: 0,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <FiBox style={{ fontSize: 14 }} />
                            <span>3D</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleClearConversation}
                          disabled={clearingChat || messages.length === 0}
                          aria-label="Clear conversation"
                          title={messages.length === 0 ? 'No messages to clear' : 'Clear entire conversation permanently'}
                          style={{
                            background: 'var(--surface)',
                            color: messages.length === 0 ? 'var(--ink-subtle)' : '#f87171',
                            border: '1px solid var(--line)',
                            borderRadius: 10,
                            width: isMobile ? 34 : 'auto',
                            height: 34,
                            padding: isMobile ? 0 : '0 10px',
                            fontSize: 'var(--text-xs)',
                            fontWeight: 700,
                            cursor: clearingChat || messages.length === 0 ? 'not-allowed' : 'pointer',
                            opacity: clearingChat || messages.length === 0 ? 0.5 : 1,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            flexShrink: 0,
                          }}
                        >
                          <FiTrash2 style={{ fontSize: 14 }} />
                          {!isMobile && <span>{clearingChat ? 'Clearing...' : 'Clear'}</span>}
                        </button>
                        <Link
                          href={`/profile/${encodeURIComponent(selectedFriend.user.username)}`}
                          aria-label="View public profile"
                          title="View public profile"
                          style={{
                            background: 'var(--surface)',
                            color: 'var(--ink-muted)',
                            border: '1px solid var(--line)',
                            borderRadius: 10,
                            width: 34,
                            height: 34,
                            padding: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <FiExternalLink style={{ fontSize: 14 }} />
                        </Link>
                      </div>
                    </div>

                    {/* Messages Scroll Area */}
                    <div className="friends-chat-scroll">
                      {loadingMessages ? (
                        <ChatMessagesSkeleton compact={isMobile} />
                      ) : activeMessagesError ? (
                        <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-muted)', maxWidth: 300 }}>
                          <div style={{ fontWeight: 700, color: '#f87171', marginBottom: 6 }}>
                            Failed to load conversation
                          </div>
                          <p style={{ fontSize: 13, margin: '0 0 14px', lineHeight: 1.5 }}>
                            {activeMessagesError}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setThreadErrors((prev) => {
                                const next = { ...prev };
                                delete next[selectedFriend.user._id];
                                return next;
                              });
                              setThreadRetryTick((n) => n + 1);
                            }}
                            style={{
                              background: 'var(--brand-gradient)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: 10,
                              padding: '8px 16px',
                              fontWeight: 700,
                              fontSize: 13,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <FiRefreshCw style={{ fontSize: 13 }} />
                            <span>Retry</span>
                          </button>
                        </div>
                      ) : messages.length === 0 ? (
                        <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-muted)', maxWidth: 280 }}>
                          <Avatar
                            config={resolveAvatarConfig(
                              selectedFriend.user.customAvatar,
                              selectedFriend.user.name
                            )}
                            size={64}
                            glow
                            className="mx-auto"
                          />
                          <div style={{ fontWeight: 800, color: 'var(--ink)', marginTop: 10 }}>
                            Say hello to {selectedFriend.user.name}!
                          </div>
                          <p style={{ fontSize: 13, marginTop: 4 }}>
                            Send a quick wave or cheer to kick off your chat.
                          </p>
                        </div>
                      ) : (
                        messages.map((m) => {
                          const isMine = Boolean(effectiveMyUserId) && m.senderId === effectiveMyUserId;
                          const isPending = m._id.startsWith('temp-');
                          const isHovered = hoveredMessageId === m._id;
                          const isDeleting = deletingMessageId === m._id;
                          const deleteBtn = isPending ? null : (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(m._id)}
                              disabled={isDeleting}
                              title="Delete this message permanently"
                              aria-label="Delete message"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: isDeleting ? 'var(--ink-subtle)' : '#f87171',
                                cursor: isDeleting ? 'wait' : 'pointer',
                                padding: 5,
                                borderRadius: 8,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                opacity: isHovered || isMobile || isDeleting ? 0.9 : 0.25,
                                transition: 'opacity 0.15s ease',
                                flexShrink: 0,
                              }}
                            >
                              <FiTrash2 style={{ fontSize: 13 }} />
                            </button>
                          );
                          return (
                            <div
                              key={m._id}
                              className="hh-chat-msg"
                              onMouseEnter={() => setHoveredMessageId(m._id)}
                              onMouseLeave={() => setHoveredMessageId((prev) => (prev === m._id ? null : prev))}
                              style={{
                                display: 'flex',
                                justifyContent: isMine ? 'flex-end' : 'flex-start',
                                alignItems: 'center',
                                gap: 6,
                                opacity: isPending ? 0.72 : 1,
                              }}
                            >
                              {!isMine && (
                                <Avatar
                                  config={resolveAvatarConfig(
                                    selectedFriend.user.customAvatar,
                                    selectedFriend.user.name
                                  )}
                                  size={isMobile ? 22 : 26}
                                />
                              )}
                              {isMine && deleteBtn}
                              <div
                                style={{
                                  maxWidth: isMobile ? '80%' : '72%',
                                  padding: isMobile ? '7px 11px' : '9px 13px',
                                  borderRadius: isMine ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                                  background: isMine ? 'var(--brand-gradient)' : 'var(--surface-raised)',
                                  color: isMine ? '#fff' : 'var(--ink)',
                                  border: isMine ? 'none' : '1px solid var(--line)',
                                  fontSize: 'var(--text-body)',
                                  lineHeight: 1.4,
                                  wordBreak: 'break-word',
                                  whiteSpace: 'pre-wrap',
                                  boxShadow: isMine
                                    ? '0 4px 14px rgba(6, 182, 212, 0.2)'
                                    : '0 2px 8px rgba(0, 0, 0, 0.1)',
                                }}
                              >
                                {m.interaction ? (
                                  <button
                                    type="button"
                                    className="duo-replay"
                                    disabled={isPending}
                                    onClick={() => m.interaction && setDuo({
                                      friendId: selectedFriendId,
                                      replay: { interaction: m.interaction, incoming: !isMine },
                                    })}
                                  >
                                    <FiPlayCircle /> {m.content}
                                    <small>Replay</small>
                                  </button>
                                ) : <div>{m.content}</div>}
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'flex-end',
                                    gap: 4,
                                    fontSize: isMobile ? 9.5 : 10.5,
                                    marginTop: 3,
                                    opacity: isMine ? 0.85 : 0.65,
                                  }}
                                >
                                  <span>{isPending ? 'Sending...' : formatMessageTime(m.createdAt)}</span>
                                  {isMine && !isPending && (
                                    <FiCheckCircle
                                      style={{
                                        fontSize: 11,
                                        color: m.readAt ? '#bbf7d0' : 'rgba(255,255,255,0.65)',
                                      }}
                                      title={m.readAt ? 'Read' : 'Sent'}
                                    />
                                  )}
                                </div>
                              </div>
                              {!isMine && deleteBtn}
                            </div>
                          );
                        })
                      )}
                      {typingByFriend[selectedFriend.user._id] && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                        >
                          <Avatar
                            config={resolveAvatarConfig(
                              selectedFriend.user.customAvatar,
                              selectedFriend.user.name
                            )}
                            size={24}
                          />
                          <div className="hh-typing-dots" aria-label={`${selectedFriend.user.name} is typing`}>
                            <span />
                            <span />
                            <span />
                          </div>
                        </motion.div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Composer */}
                    <div className="friends-composer">
                      <div className="chip-row" style={{ gap: 6, flexWrap: isMobile ? 'nowrap' : 'wrap', paddingBottom: 2 }}>
                        <button type="button" className="duo-open"
                          onClick={() => setDuo({ friendId: selectedFriendId })}>
                          <FiUsers /> Avatars
                        </button>
                        {QUICK_CHEERS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleSendMessage(emoji)}
                            style={{
                              background: 'var(--surface-raised)',
                              border: '1px solid var(--line)',
                              borderRadius: 999,
                              padding: isMobile ? '3px 9px' : '4px 11px',
                              fontSize: isMobile ? 13 : 'var(--text-body)',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                            title={`Send ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSendMessage();
                        }}
                        style={{ display: 'flex', gap: 8, alignItems: 'center' }}
                      >
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => handleDraftChange(e.target.value)}
                          placeholder={`Message ${selectedFriend.user.name}...`}
                          maxLength={2000}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            background: 'var(--bg)',
                            border: '1.5px solid var(--line)',
                            borderRadius: 999,
                            padding: isMobile ? '8px 13px' : '10px 16px',
                            color: 'var(--ink)',
                            fontSize: 'var(--text-body)',
                            outline: 'none',
                            minHeight: isMobile ? 38 : 44,
                          }}
                        />
                        <motion.button
                          whileTap={{ scale: 0.9 }}
                          type="submit"
                          disabled={!draft.trim() || sending}
                          aria-label="Send message"
                          style={{
                            background: 'var(--brand-gradient)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 999,
                            padding: isMobile ? '0' : '0 18px',
                            minHeight: isMobile ? 38 : 44,
                            minWidth: isMobile ? 38 : 44,
                            fontWeight: 700,
                            fontSize: 'var(--text-sm)',
                            cursor: !draft.trim() || sending ? 'not-allowed' : 'pointer',
                            opacity: !draft.trim() || sending ? 0.55 : 1,
                            boxShadow: draft.trim() ? '0 4px 14px var(--neon-glow)' : 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            flexShrink: 0,
                            transition: 'opacity 0.15s ease, box-shadow 0.15s ease',
                          }}
                        >
                          <FiSend style={{ fontSize: 16 }} />
                          {!isMobile && <span>Send</span>}
                        </motion.button>
                      </form>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {/* Right Live 3D Friend Companion Panel (wide screens) */}
            {isWide && selectedFriend && show3DCompanion && (
              <div
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 20,
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  height: 'min(72vh, 660px)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    3D Companion
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: isOnline(selectedFriend.user._id, selectedFriend.online)
                        ? '#10b981'
                        : 'var(--ink-muted)',
                    }}
                  >
                    {isOnline(selectedFriend.user._id, selectedFriend.online) ? '● Live' : 'Offline'}
                  </span>
                </div>

                <div style={{ flex: 1, minHeight: 280, borderRadius: 18, overflow: 'hidden' }}>
                  <Avatar3DCanvas
                    config={resolveAvatarConfig(
                      selectedFriend.user.customAvatar,
                      selectedFriend.user.name
                    )}
                    compact
                    waveSignal={friendWaveSignal}
                    badgeLabel={selectedFriend.user.customAvatar?.name || selectedFriend.user.name}
                  />
                </div>

                <div
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--line)',
                    borderRadius: 14,
                    padding: '10px 12px',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 'var(--text-body)', color: 'var(--ink)' }}>
                    {selectedFriend.user.name}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--brand)', marginBottom: 4 }}>
                    @{selectedFriend.user.username}
                  </div>
                  {selectedFriend.user.bio && (
                    <p style={{ fontSize: 12, color: 'var(--ink-muted)', margin: 0, lineHeight: 1.45 }}>
                      {selectedFriend.user.bio}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setFriendWaveSignal((n) => n + 1);
                      handleSendMessage(interactions.wave.content, 'wave');
                    }}
                    style={{
                      flex: 1,
                      background: 'var(--brand-soft)',
                      border: '1px solid var(--brand-border)',
                      color: 'var(--brand)',
                      borderRadius: 10,
                      padding: '8px 10px',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Send Wave 👋
                  </button>
                  <Link
                    href={`/profile/${encodeURIComponent(selectedFriend.user.username)}`}
                    style={{
                      background: 'var(--surface-raised)',
                      border: '1px solid var(--line)',
                      color: 'var(--ink)',
                      borderRadius: 10,
                      padding: '8px 12px',
                      fontSize: 12.5,
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Profile
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─────────── TAB 2: FRIENDS LIST ─────────── */}
        {!loading && activeTab === 'friends' && (
          friends.length === 0 ? (
            <div
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--card-radius)',
                padding: 'clamp(28px, 6vw, 48px) clamp(14px, 3vw, 20px)',
                textAlign: 'center',
              }}
            >
              <FiUsers style={{ fontSize: 'clamp(30px, 6vw, 40px)', color: 'var(--brand)', marginBottom: 10 }} />
              <h3 style={{ fontSize: 'var(--text-h2)', fontWeight: 800, color: 'var(--ink)', marginBottom: 6 }}>
                You haven&apos;t added any friends yet
              </h3>
              <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 16 }}>
                Search for friends by username to send requests and unlock live messaging.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('find')}
                style={{
                  background: 'var(--brand-gradient)',
                  color: '#fff',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Find Friends
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
                gap: 16,
              }}
            >
              {friends.map((f) => {
                const friendOnline = isOnline(f.user._id, f.online);
                return (
                  <div
                    key={f.friendshipId}
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--line)',
                      borderRadius: 18,
                      padding: 18,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTarget({
                            userId: f.user._id,
                            username: f.user.username,
                            name: f.user.name,
                            bio: f.user.bio,
                            online: friendOnline,
                            isFriend: true,
                            customAvatar: f.user.customAvatar,
                          })
                        }
                        title="Open 3D avatar"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          position: 'relative',
                          flexShrink: 0,
                        }}
                      >
                        <Avatar config={resolveAvatarConfig(f.user.customAvatar, f.user.name)} size={54} glow={friendOnline} />
                        <span
                          style={{
                            position: 'absolute',
                            bottom: 1,
                            right: 1,
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            background: friendOnline ? '#10b981' : '#64748b',
                            border: '2px solid var(--surface)',
                          }}
                        />
                      </button>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 'var(--text-h3)', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {f.user.name}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand)' }}>
                          @{f.user.username}
                        </div>
                        <div style={{ fontSize: 11.5, color: friendOnline ? '#10b981' : 'var(--ink-muted)', fontWeight: 600, marginTop: 2 }}>
                          {friendOnline ? '● Online now' : 'Offline'}
                        </div>
                      </div>
                    </div>

                    {f.user.bio && (
                      <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0, lineHeight: 1.45 }}>
                        {f.user.bio}
                      </p>
                    )}

                    <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => openChatWithFriend(f.user._id)}
                        style={{
                          flex: 1,
                          background: 'var(--brand-gradient)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 10,
                          padding: '9px 12px',
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                        }}
                      >
                        <FiMessageCircle />
                        <span>Message</span>
                        {f.unreadCount > 0 && ` (${f.unreadCount})`}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTarget({
                            userId: f.user._id,
                            username: f.user.username,
                            name: f.user.name,
                            bio: f.user.bio,
                            online: friendOnline,
                            isFriend: true,
                            customAvatar: f.user.customAvatar,
                          })
                        }
                        title="View 3D Companion"
                        style={{
                          background: 'var(--brand-soft)',
                          color: 'var(--brand)',
                          border: '1px solid var(--brand-border)',
                          borderRadius: 10,
                          padding: '9px 11px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        <FiBox />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFriendshipAction(f.friendshipId, 'remove', f.user._id)}
                        disabled={Boolean(busyIds[f.friendshipId])}
                        title="Remove friend"
                        style={{
                          background: 'transparent',
                          color: 'var(--ink-muted)',
                          border: '1px solid var(--line)',
                          borderRadius: 10,
                          padding: '9px 11px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* ─────────── TAB 3: REQUESTS ─────────── */}
        {!loading && activeTab === 'requests' && (
          <div style={{ display: 'grid', gap: 24 }}>
            <section>
              <h2 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)', marginBottom: 10 }}>
                Incoming Requests ({incomingRequests.length})
              </h2>
              {incomingRequests.length === 0 ? (
                <div
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--line)',
                    borderRadius: 16,
                    padding: '28px 18px',
                    textAlign: 'center',
                    color: 'var(--ink-muted)',
                    fontSize: 'var(--text-body)',
                  }}
                >
                  No pending friend requests right now.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {incomingRequests.map((req) => (
                    <div
                      key={req.friendshipId}
                      style={{
                        background: 'var(--surface)',
                        border: '1px solid var(--line)',
                        borderRadius: 16,
                        padding: '14px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewTarget({
                              userId: req.user._id,
                              username: req.user.username,
                              name: req.user.name,
                              bio: req.user.bio,
                              customAvatar: req.user.customAvatar,
                            })
                          }
                          style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}
                        >
                          <Avatar config={resolveAvatarConfig(req.user.customAvatar, req.user.name)} size={48} glow />
                        </button>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 'var(--text-body)', color: 'var(--ink)' }}>
                            {req.user.name}
                          </div>
                          <Link
                            href={`/profile/${encodeURIComponent(req.user.username)}`}
                            style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand)', textDecoration: 'none' }}
                          >
                            @{req.user.username}
                          </Link>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => handleFriendshipAction(req.friendshipId, 'accept', req.user._id)}
                          disabled={Boolean(busyIds[req.friendshipId])}
                          style={{
                            background: 'var(--brand-gradient)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 10,
                            padding: '9px 16px',
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <FiCheck />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFriendshipAction(req.friendshipId, 'decline', req.user._id)}
                          disabled={Boolean(busyIds[req.friendshipId])}
                          style={{
                            background: 'transparent',
                            color: 'var(--ink-muted)',
                            border: '1px solid var(--line)',
                            borderRadius: 10,
                            padding: '9px 14px',
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <FiX />
                          <span>Decline</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)', marginBottom: 10 }}>
                Sent Requests ({outgoingRequests.length})
              </h2>
              {outgoingRequests.length === 0 ? (
                <div
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--line)',
                    borderRadius: 16,
                    padding: '24px 18px',
                    textAlign: 'center',
                    color: 'var(--ink-muted)',
                    fontSize: 'var(--text-body)',
                  }}
                >
                  You have no outgoing friend requests.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {outgoingRequests.map((req) => (
                    <div
                      key={req.friendshipId}
                      style={{
                        background: 'var(--surface)',
                        border: '1px solid var(--line)',
                        borderRadius: 16,
                        padding: '14px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar config={resolveAvatarConfig(req.user.customAvatar, req.user.name)} size={46} />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 'var(--text-body)', color: 'var(--ink)' }}>
                            {req.user.name}
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ color: 'var(--brand)', fontWeight: 600 }}>@{req.user.username}</span>
                            <span>•</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#f59e0b' }}>
                              <FiClock style={{ fontSize: 11 }} /> Pending
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleFriendshipAction(req.friendshipId, 'cancel', req.user._id)}
                        disabled={Boolean(busyIds[req.friendshipId])}
                        style={{
                          background: 'transparent',
                          color: 'var(--ink-muted)',
                          border: '1px solid var(--line)',
                          borderRadius: 10,
                          padding: '8px 14px',
                          fontWeight: 600,
                          fontSize: 13,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ─────────── TAB 4: FIND FRIENDS ─────────── */}
        {!loading && activeTab === 'find' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              onSubmit={handleExactUserSearch}
              style={{
                display: 'flex',
                gap: 10,
                flexWrap: 'wrap',
                maxWidth: 620,
                width: '100%',
              }}
            >
              <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 0 }}>
                <FiSearch
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--ink-muted)',
                    fontSize: 'var(--text-h3)',
                  }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (searchHint) setSearchHint('');
                    if (!e.target.value.trim()) {
                      setHasSearched(false);
                      setSearchResults([]);
                    }
                  }}
                  placeholder="Enter exact @username or email address..."
                  style={{
                    width: '100%',
                    padding: '12px 16px 12px 42px',
                    borderRadius: 14,
                    border: '1.5px solid var(--line)',
                    background: 'var(--surface)',
                    color: 'var(--ink)',
                    fontSize: 'var(--text-body)',
                    outline: 'none',
                    minHeight: 46,
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                style={{
                  background: 'var(--brand-gradient)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 14,
                  padding: '0 22px',
                  minHeight: 46,
                  fontWeight: 700,
                  fontSize: 'var(--text-body)',
                  cursor: searching ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  opacity: searching ? 0.7 : 1,
                }}
              >
                <FiSearch style={{ fontSize: 15 }} />
                <span>{searching ? 'Searching...' : 'Find'}</span>
              </button>
            </form>

            {searchHint && (
              <div style={{ color: '#f59e0b', fontSize: 13.5, fontWeight: 600 }}>
                {searchHint}
              </div>
            )}

            {searching ? (
              <div style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-body)' }}>Looking up exact match...</div>
            ) : !hasSearched ? (
              <div
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 16,
                  padding: '36px 20px',
                  textAlign: 'center',
                  color: 'var(--ink-muted)',
                  fontSize: 'var(--text-body)',
                  maxWidth: 620,
                }}
              >
                <FiSearch style={{ fontSize: 30, color: 'var(--brand)', marginBottom: 10 }} />
                <div style={{ fontWeight: 800, color: 'var(--ink)', fontSize: 'var(--text-body)', marginBottom: 6 }}>
                  Private Friend Lookup
                </div>
                <p style={{ margin: 0, lineHeight: 1.55 }}>
                  For everyone&apos;s privacy, we don&apos;t show a public list of all users. Enter a friend&apos;s exact <strong>@username</strong> or <strong>email address</strong> above to find them and send a request.
                </p>
              </div>
            ) : searchResults.length === 0 ? (
              <div
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 16,
                  padding: '36px 20px',
                  textAlign: 'center',
                  color: 'var(--ink-muted)',
                  fontSize: 'var(--text-body)',
                  maxWidth: 620,
                }}
              >
                No user found matching that exact username or email address. Double-check the spelling and try again.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))',
                  gap: 14,
                }}
              >
                {searchResults.map((u) => (
                  <div
                    key={u._id}
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--line)',
                      borderRadius: 18,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTarget({
                            userId: u._id,
                            username: u.username,
                            name: u.name,
                            bio: u.bio,
                            isFriend: u.friendshipStatus === 'friends',
                            online: isOnline(u._id, u.online),
                            customAvatar: u.customAvatar,
                          })
                        }
                        title="Preview 3D Avatar"
                        style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', flexShrink: 0 }}
                      >
                        <Avatar config={resolveAvatarConfig(u.customAvatar, u.name)} size={50} />
                      </button>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 'var(--text-body)', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {u.name}
                        </div>
                        <Link
                          href={`/profile/${encodeURIComponent(u.username)}`}
                          style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--brand)', textDecoration: 'none' }}
                        >
                          @{u.username}
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTarget({
                            userId: u._id,
                            username: u.username,
                            name: u.name,
                            bio: u.bio,
                            isFriend: u.friendshipStatus === 'friends',
                            online: isOnline(u._id, u.online),
                            customAvatar: u.customAvatar,
                          })
                        }
                        title="Inspect 3D companion"
                        style={{
                          background: 'var(--surface-raised)',
                          border: '1px solid var(--line)',
                          color: 'var(--ink-muted)',
                          borderRadius: 9,
                          padding: 7,
                          cursor: 'pointer',
                          display: 'inline-flex',
                        }}
                      >
                        <FiBox style={{ fontSize: 14 }} />
                      </button>
                    </div>

                    {u.bio && (
                      <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', margin: 0, lineHeight: 1.45 }}>
                        {u.bio}
                      </p>
                    )}

                    <div style={{ marginTop: 'auto' }}>
                      {u.friendshipStatus === 'friends' ? (
                        <button
                          type="button"
                          onClick={() => openChatWithFriend(u._id)}
                          style={{
                            width: '100%',
                            background: 'var(--brand-soft)',
                            color: 'var(--brand)',
                            border: '1px solid var(--brand-border)',
                            borderRadius: 10,
                            padding: '9px 14px',
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <FiUserCheck />
                          <span>Friends · Message</span>
                        </button>
                      ) : u.friendshipStatus === 'outgoing_pending' && u.friendshipId ? (
                        <button
                          type="button"
                          onClick={() => handleFriendshipAction(u.friendshipId!, 'cancel', u._id)}
                          disabled={Boolean(busyIds[u.friendshipId])}
                          style={{
                            width: '100%',
                            background: 'rgba(245, 158, 11, 0.12)',
                            color: '#f59e0b',
                            border: '1px solid rgba(245, 158, 11, 0.35)',
                            borderRadius: 10,
                            padding: '9px 14px',
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <FiUserX />
                          <span>Requested · Cancel</span>
                        </button>
                      ) : u.friendshipStatus === 'incoming_pending' && u.friendshipId ? (
                        <button
                          type="button"
                          onClick={() => handleFriendshipAction(u.friendshipId!, 'accept', u._id)}
                          disabled={Boolean(busyIds[u.friendshipId])}
                          style={{
                            width: '100%',
                            background: 'var(--brand-gradient)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 10,
                            padding: '9px 14px',
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <FiCheck />
                          <span>Accept Request</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSendFriendRequest(u._id, u.username)}
                          disabled={Boolean(busyIds[u._id])}
                          style={{
                            width: '100%',
                            background: 'var(--brand-gradient)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 10,
                            padding: '9px 14px',
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <FiUserPlus />
                          <span>{busyIds[u._id] ? 'Sending...' : 'Add Friend'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {duo && activeTab === 'messages' && selectedFriend && duo.friendId === selectedFriendId && (
        <AvatarDuo
          me={myAvatarCfg}
          friend={resolveAvatarConfig(selectedFriend.user.customAvatar, selectedFriend.user.name)}
          name={selectedFriend.user.name}
          replay={duo.replay}
          onClose={() => setDuo(null)}
          sending={sending}
          onSend={interaction => {
            setDuo(null);
            void handleSendMessage(interactions[interaction].content, interaction);
          }}
        />
      )}
      <Avatar3DModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}

export default function FriendsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '100vh', background: 'transparent' }}>
                    <FriendsPageSkeleton />
        </div>
      }
    >
      <FriendsContent />
    </Suspense>
  );
}
