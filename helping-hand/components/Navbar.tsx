'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@auth0/nextjs-auth0/client';
import {
  FiBell,
  FiTarget,
  FiPlusCircle,
  FiUser,
  FiCompass,
  FiMap,
  FiLogOut,
  FiLogIn,
  FiMenu,
  FiX,
  FiArrowRight,
  FiSmile,
  FiRepeat,
  FiUsers,
} from 'react-icons/fi';
import ThemeToggle from './ThemeToggle';
import BrandLogo from './BrandLogo';
import Avatar from './Avatar';
import { useRealtime } from './RealtimeProvider';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [isTiny, setIsTiny] = useState(false);
  const { user, isLoading } = useUser();
  const {
    isConnected,
    currentUserAvatar,
    pendingGoalNotificationsCount,
    pendingFriendRequestsCount,
    unreadMessagesCount,
  } = useRealtime();
  const pendingCount = pendingGoalNotificationsCount + pendingFriendRequestsCount;
  const friendsBadge = pendingFriendRequestsCount + unreadMessagesCount;

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const mqCompact = window.matchMedia('(max-width: 1120px)');
    const mqTiny = window.matchMedia('(max-width: 420px)');
    const sync = () => {
      setIsCompact(mqCompact.matches);
      setIsTiny(mqTiny.matches);
      if (!mqCompact.matches) setMobileOpen(false);
    };
    sync();
    mqCompact.addEventListener('change', sync);
    mqTiny.addEventListener('change', sync);
    return () => {
      mqCompact.removeEventListener('change', sync);
      mqTiny.removeEventListener('change', sync);
    };
  }, []);

  const navLinks = [
    { href: '/goals', label: 'Goals' },
    { href: '/daily-goals', label: 'Daily Goals' },
    { href: '/friends', label: 'Friends', badge: friendsBadge, liveDot: isConnected },
    { href: '/goals/new', label: 'New Goal' },
    { href: '/avatar', label: '3D Avatar' },
    { href: '/notifications', label: 'Notifications', badge: pendingCount },
    { href: '/profile', label: 'Profile' },
  ];

  const mobileNavItems = [
    { href: '/goals', label: 'All Goals', icon: FiTarget },
    { href: '/daily-goals', label: 'Daily Goals', icon: FiRepeat },
    { href: '/friends', label: 'Friends & Chat', icon: FiUsers, badge: friendsBadge },
    { href: '/goals/new', label: 'Create New Goal', icon: FiPlusCircle },
    { href: '/avatar', label: '3D Avatar Studio', icon: FiSmile },
    { href: '/notifications', label: 'Notifications', icon: FiBell, badge: pendingCount },
    { href: '/profile', label: 'Profile & Settings', icon: FiUser },
    { href: '/#features', label: 'Features', icon: FiCompass },
    { href: '/#how-it-works', label: 'How It Works', icon: FiMap },
  ];

  return (
    <>
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          width: '100%',
          zIndex: 1000,
        }}
      >
        <nav
          style={{
            width: '100%',
            background: 'var(--surface-glass)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderBottom: isScrolled
              ? '1px solid rgba(34, 211, 238, 0.36)'
              : '1px solid var(--line)',
            boxShadow: isScrolled
              ? '0 10px 32px rgba(2, 10, 14, 0.42), 0 0 20px rgba(6, 182, 212, 0.12)'
              : '0 4px 20px rgba(2, 10, 14, 0.18)',
            transition: 'box-shadow 0.25s ease, border-color 0.25s ease',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 1600,
              margin: '0 auto',
              padding: '0 clamp(14px, 3vw, 40px)',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: isCompact ? 60 : 68,
              gap: 'clamp(10px, 1.5vw, 20px)',
              boxSizing: 'border-box',
            }}
          >
            {/* Logo */}
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                textDecoration: 'none',
                flexShrink: 0,
              }}
            >
              <motion.span
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.2 }}
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                <BrandLogo
                  iconSize={isCompact ? 30 : 34}
                  fontSize={isTiny ? '15px' : 'clamp(16px, 2vw, 19px)'}
                />
              </motion.span>
            </Link>

            {/* Desktop Nav Links (Centered across full-width navbar) */}
            {!isCompact && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 1,
                  minWidth: 0,
                  gap: 'clamp(14px, 1.8vw, 28px)',
                  flexWrap: 'nowrap',
                }}
              >
                {navLinks.map(({ href, label, badge, liveDot }) => (
                  <Link
                    key={label}
                    href={href}
                    style={{
                      color: 'var(--ink-muted)',
                      textDecoration: 'none',
                      fontSize: 13.5,
                      fontWeight: 600,
                      transition: 'color 0.2s ease, transform 0.2s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      whiteSpace: 'nowrap',
                    }}
                    onMouseEnter={(e) => {
                      const el = e.currentTarget as HTMLElement;
                      el.style.color = 'var(--brand)';
                      el.style.transform = 'translateY(-1px)';
                    }}
                    onMouseLeave={(e) => {
                      const el = e.currentTarget as HTMLElement;
                      el.style.color = 'var(--ink-muted)';
                      el.style.transform = 'translateY(0)';
                    }}
                  >
                    <span>{label}</span>
                    {liveDot && (
                      <span
                        title="Live updates connected"
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: '#10b981',
                          boxShadow: '0 0 8px rgba(16, 185, 129, 0.7)',
                        }}
                      />
                    )}
                    {badge !== undefined && badge > 0 && (
                      <span
                        style={{
                          background: '#ef4444',
                          color: '#fff',
                          borderRadius: 10,
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '1px 6px',
                          lineHeight: '16px',
                        }}
                      >
                        {badge}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}

            {/* Right Controls */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                gap: isCompact ? 8 : 10,
                flexShrink: 0,
              }}
            >
              {/* Mobile/Tablet notification bell */}
              {isCompact && (
                <Link
                  href="/notifications"
                  style={{
                    position: 'relative',
                    textDecoration: 'none',
                    padding: 8,
                    borderRadius: 8,
                    color: 'var(--ink)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Notifications"
                >
                  <FiBell style={{ fontSize: 19 }} />
                  {pendingCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 2,
                        right: 2,
                        background: '#ef4444',
                        color: '#fff',
                        borderRadius: '50%',
                        width: 16,
                        height: 16,
                        fontSize: 10,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
              )}

              {/* Desktop Theme Toggle */}
              {!isCompact && <ThemeToggle />}

              {/* User profile or Login */}
              {!isLoading && user ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Link
                    href="/profile"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      textDecoration: 'none',
                      color: 'inherit',
                      padding: 4,
                      borderRadius: 20,
                    }}
                    title="View & Edit Profile"
                  >
                    {currentUserAvatar ? (
                      <div
                        style={{
                          borderRadius: '50%',
                          padding: 1,
                          border: `2px solid ${currentUserAvatar.tone || 'var(--brand)'}`,
                          boxShadow: `0 0 10px ${currentUserAvatar.tone || 'var(--neon-glow)'}`,
                          display: 'flex',
                        }}
                      >
                        <Avatar config={currentUserAvatar} size={28} />
                      </div>
                    ) : user.picture ? (
                      <img
                        src={user.picture}
                        alt={user.name || 'User avatar'}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          border: '2px solid var(--brand)',
                          boxShadow: '0 0 10px var(--neon-glow)',
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: 'var(--brand-soft)',
                          color: 'var(--brand)',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 14,
                        }}
                      >
                        {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    {!isCompact && (
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: 'var(--ink)',
                          maxWidth: 110,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {user.name || user.email}
                      </span>
                    )}
                  </Link>

                  {!isCompact && (
                    <a
                      href="/auth/logout"
                      style={{
                        color: 'var(--ink-subtle)',
                        textDecoration: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        padding: '7px 12px',
                        borderRadius: 999,
                        border: '1px solid var(--line)',
                        transition: 'all 0.2s',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={(e) => {
                        const el = e.currentTarget;
                        el.style.color = 'var(--danger)';
                        el.style.borderColor = 'var(--danger)';
                      }}
                      onMouseLeave={(e) => {
                        const el = e.currentTarget;
                        el.style.color = 'var(--ink-subtle)';
                        el.style.borderColor = 'var(--line)';
                      }}
                    >
                      <FiLogOut style={{ fontSize: 14 }} />
                      <span>Log Out</span>
                    </a>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {!isTiny && (
                    <a
                      href="/auth/login"
                      style={{
                        color: 'var(--ink-muted)',
                        textDecoration: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        padding: isCompact ? '6px 11px' : '8px 14px',
                        borderRadius: 999,
                        border: '1px solid var(--line)',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <FiLogIn style={{ fontSize: 14 }} />
                      <span>Log In</span>
                    </a>
                  )}
                  {!isCompact && (
                    <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                      <Link
                        href="/goals"
                        style={{
                          background: 'var(--brand-gradient)',
                          color: '#fff',
                          textDecoration: 'none',
                          borderRadius: 999,
                          padding: '9px 18px',
                          fontWeight: 700,
                          fontSize: 13,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          boxShadow: '0 4px 18px var(--neon-glow)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span>Get Started</span>
                        <FiArrowRight style={{ fontSize: 14 }} />
                      </Link>
                    </motion.div>
                  )}
                </div>
              )}

              {/* Mobile / Tablet hamburger */}
              {isCompact && (
                <button
                  type="button"
                  onClick={() => setMobileOpen(!mobileOpen)}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--line)',
                    borderRadius: 10,
                    padding: '7px 9px',
                    color: 'var(--ink)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 38,
                    minWidth: 38,
                  }}
                  aria-label="Toggle navigation menu"
                >
                  {mobileOpen ? <FiX style={{ fontSize: 20 }} /> : <FiMenu style={{ fontSize: 20 }} />}
                </button>
              )}
            </div>
          </div>

          {/* Mobile / Tablet Drawer */}
          <AnimatePresence>
            {isCompact && mobileOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                style={{
                  borderTop: '1px solid var(--line)',
                  padding: '14px clamp(14px, 4vw, 24px) 22px',
                  width: '100%',
                  boxSizing: 'border-box',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxHeight: 'calc(100svh - 60px)',
                  overflowY: 'auto',
                }}
              >
                {mobileNavItems.map(({ href, label, icon: Icon, badge }) => (
                  <Link
                    key={label}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    style={{
                      color: 'var(--ink)',
                      textDecoration: 'none',
                      fontSize: 14.5,
                      fontWeight: 600,
                      padding: '11px 14px',
                      borderRadius: 11,
                      background: 'var(--surface-raised)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Icon style={{ fontSize: 17, color: 'var(--brand)' }} />
                      <span>{label}</span>
                    </div>
                    {badge !== undefined && badge > 0 && (
                      <span
                        style={{
                          background: '#ef4444',
                          color: '#fff',
                          borderRadius: 12,
                          fontSize: 11.5,
                          fontWeight: 800,
                          padding: '2px 8px',
                        }}
                      >
                        {badge} new
                      </span>
                    )}
                  </Link>
                ))}

                <ThemeToggle variant="menu-item" />

                {user ? (
                  <a
                    href="/auth/logout"
                    style={{
                      color: '#ef4444',
                      textDecoration: 'none',
                      fontSize: 14,
                      fontWeight: 700,
                      padding: '11px 14px',
                      borderRadius: 11,
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      background: 'rgba(239, 68, 68, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      marginTop: 4,
                    }}
                  >
                    <FiLogOut style={{ fontSize: 17 }} />
                    <span>Log Out</span>
                  </a>
                ) : (
                  <a
                    href="/auth/login"
                    style={{
                      color: 'var(--brand)',
                      textDecoration: 'none',
                      fontSize: 14,
                      fontWeight: 700,
                      padding: '11px 14px',
                      borderRadius: 11,
                      border: '1px solid var(--brand)',
                      background: 'var(--brand-soft)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      marginTop: 4,
                    }}
                  >
                    <FiLogIn style={{ fontSize: 17 }} />
                    <span>Log In</span>
                  </a>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </nav>
      </header>
      {/* Spacer so page content never slips underneath the fixed full-width navbar */}
      <div style={{ height: isCompact ? 60 : 68, width: '100%', flexShrink: 0 }} aria-hidden="true" />
    </>
  );
}
