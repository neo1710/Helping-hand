'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useUser } from '@auth0/nextjs-auth0/client';
import {
  FiTarget,
  FiRepeat,
  FiPlusSquare,
  FiUsers,
  FiUser,
} from 'react-icons/fi';
import { useRealtime } from './RealtimeProvider';
import Avatar from './Avatar';

interface NavTab {
  href: string;
  label: string;
  icon: typeof FiTarget;
  match: (pathname: string) => boolean;
  badge?: number;
  isCreate?: boolean;
  isProfile?: boolean;
}

export default function BottomNav() {
  const pathname = usePathname() || '/';
  const { user } = useUser();
  const {
    currentUserAvatar,
    pendingFriendRequestsCount,
    unreadMessagesCount,
  } = useRealtime();

  const [isCompact, setIsCompact] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1120px)');
    const sync = () => setIsCompact(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Automatically tuck the bottom bar away while inside a full-screen mobile chat thread
  useEffect(() => {
    const checkChatAttr = () => {
      setChatOpen(document.body.getAttribute('data-chat-open') === 'true');
    };
    checkChatAttr();
    const observer = new MutationObserver(checkChatAttr);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-chat-open'],
    });
    return () => observer.disconnect();
  }, []);

  if (!isCompact || chatOpen) return null;

  const friendsBadge = pendingFriendRequestsCount + unreadMessagesCount;

  const tabs: NavTab[] = [
    {
      href: '/goals',
      label: 'Goals',
      icon: FiTarget,
      match: (p) => p === '/goals' || (p.startsWith('/goals/') && !p.startsWith('/goals/new')),
    },
    {
      href: '/daily-goals',
      label: 'Daily',
      icon: FiRepeat,
      match: (p) => p.startsWith('/daily-goals'),
    },
    {
      href: '/goals/new',
      label: 'Create',
      icon: FiPlusSquare,
      isCreate: true,
      match: (p) => p === '/goals/new',
    },
    {
      href: '/friends',
      label: 'Friends',
      icon: FiUsers,
      badge: friendsBadge,
      match: (p) => p.startsWith('/friends'),
    },
    {
      href: '/profile',
      label: 'Profile',
      icon: FiUser,
      isProfile: true,
      match: (p) => p.startsWith('/profile'),
    },
  ];

  return (
    <nav
      aria-label="Primary bottom navigation"
      className="hh-bottom-nav"
    >
      <div className="hh-bottom-nav-inner">
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-label={tab.label}
              aria-current={active ? 'page' : undefined}
              className={`hh-bottom-nav-item${active ? ' is-active' : ''}`}
            >
              <motion.span
                whileTap={{ scale: 0.86 }}
                transition={{ duration: 0.12 }}
                className="hh-bottom-nav-icon-wrap"
              >
                {tab.isProfile && user && currentUserAvatar ? (
                  <span
                    className={`hh-bottom-nav-avatar${active ? ' is-active' : ''}`}
                  >
                    <Avatar config={currentUserAvatar} size={24} />
                  </span>
                ) : tab.isProfile && user?.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name || 'Profile'}
                    className={`hh-bottom-nav-avatar-img${active ? ' is-active' : ''}`}
                  />
                ) : (
                  <Icon
                    style={{
                      fontSize: tab.isCreate ? 25 : 22,
                      strokeWidth: active ? 2.6 : 1.9,
                    }}
                  />
                )}

                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="hh-bottom-nav-badge">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </motion.span>

              {/* Active sliding indicator pill just like Instagram's bottom slider */}
              {active && (
                <motion.span
                  layoutId="hhBottomNavIndicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="hh-bottom-nav-indicator"
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
