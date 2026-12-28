'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@auth0/nextjs-auth0/client';
import {
  FiBell,
  FiCompass,
  FiMap,
  FiHome,
  FiLogOut,
  FiLogIn,
  FiMenu,
  FiX,
  FiArrowRight,
  FiSmile,
  FiTarget,
  FiRepeat,
  FiUsers,
  FiPlusCircle,
  FiUser,
} from 'react-icons/fi';
import ThemeToggle from './ThemeToggle';
import BrandLogo from './BrandLogo';
import Avatar from './Avatar';
import { useRealtime } from './RealtimeProvider';

interface DesktopLinkItem {
  href: string;
  label: string;
  icon: typeof FiTarget;
  match: (pathname: string) => boolean;
  badge?: number;
  liveDot?: boolean;
}

interface MobileDrawerItem {
  href: string;
  label: string;
  icon: typeof FiHome;
  match: (pathname: string) => boolean;
  badge?: number;
}

function DesktopNavLinks({ items }: { items: DesktopLinkItem[] }) {
  const pathname = usePathname() || '/';
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);

  return (
    <div
      className="hh-desktop-nav-pill"
      onMouseLeave={() => setHoveredHref(null)}
    >
      {items.map(({ href, label, icon: Icon, match, badge, liveDot }) => {
        const active = match(pathname);
        const hovered = hoveredHref === href && !active;

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`hh-desktop-nav-link${active ? ' is-active' : ''}`}
            onMouseEnter={() => setHoveredHref(href)}
            onFocus={() => setHoveredHref(href)}
            onBlur={() => setHoveredHref(null)}
          >
            {active && (
              <motion.span
                layoutId="hhDesktopNavActive"
                transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                className="hh-desktop-nav-active-bg"
              />
            )}
            {hovered && (
              <motion.span
                layoutId="hhDesktopNavHover"
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                className="hh-desktop-nav-hover-bg"
              />
            )}
            <Icon className="hh-nav-tab-icon" />
            <span>{label}</span>
            {liveDot && (
              <span
                title="Live updates connected"
                className="hh-desktop-nav-live-dot"
              />
            )}
            {badge !== undefined && badge > 0 && (
              <span className="hh-nav-badge">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

function MobileBellLink({ pendingCount }: { pendingCount: number }) {
  const pathname = usePathname() || '/';
  const active = pathname.startsWith('/notifications');

  return (
    <Link
      href="/notifications"
      className={`hh-mobile-bell${active ? ' is-active' : ''}`}
      aria-current={active ? 'page' : undefined}
      title="Notifications"
    >
      <motion.span whileTap={{ scale: 0.88 }} style={{ display: 'inline-flex' }}>
        <FiBell style={{ fontSize: 19 }} />
      </motion.span>
      {pendingCount > 0 && (
        <span
          style={{
            position: 'absolute',
            top: 2,
            right: 2,
            background: 'linear-gradient(135deg, #f43f5e, #ef4444)',
            color: '#fff',
            borderRadius: '50%',
            minWidth: 16,
            height: 16,
            padding: '0 3px',
            fontSize: 10,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(239, 68, 68, 0.5)',
          }}
        >
          {pendingCount > 9 ? '9+' : pendingCount}
        </span>
      )}
    </Link>
  );
}

function MobileDrawerLinks({
  items,
  onNavigate,
}: {
  items: MobileDrawerItem[];
  onNavigate: () => void;
}) {
  const pathname = usePathname() || '/';

  return (
    <>
      {items.map(({ href, label, icon: Icon, match, badge }, i) => {
        const active = match(pathname);
        return (
          <motion.div
            key={label}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.035, duration: 0.18 }}
          >
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`hh-drawer-link${active ? ' is-active' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    background: active ? 'var(--brand-gradient)' : 'var(--brand-soft)',
                    color: active ? '#fff' : 'var(--brand)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: active ? '0 3px 10px var(--neon-glow)' : 'none',
                    flexShrink: 0,
                  }}
                >
                  <Icon style={{ fontSize: 13.5 }} />
                </span>
                <span>{label}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {badge !== undefined && badge > 0 && (
                  <span className="hh-nav-badge" style={{ padding: '1px 7px', fontSize: 10 }}>
                    {badge}
                  </span>
                )}
                {active && (
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: 'var(--brand)',
                      boxShadow: '0 0 8px var(--brand)',
                    }}
                  />
                )}
              </div>
            </Link>
          </motion.div>
        );
      })}
    </>
  );
}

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

  const navLinks: DesktopLinkItem[] = [
    {
      href: '/goals',
      label: 'Goals',
      icon: FiTarget,
      match: (p) => p === '/goals' || (p.startsWith('/goals/') && !p.startsWith('/goals/new')),
    },
    {
      href: '/daily-goals',
      label: 'Daily Goals',
      icon: FiRepeat,
      match: (p) => p.startsWith('/daily-goals'),
    },
    {
      href: '/friends',
      label: 'Friends',
      icon: FiUsers,
      badge: friendsBadge,
      liveDot: isConnected,
      match: (p) => p.startsWith('/friends'),
    },
    {
      href: '/goals/new',
      label: 'New Goal',
      icon: FiPlusCircle,
      match: (p) => p === '/goals/new',
    },
    {
      href: '/avatar',
      label: '3D Avatar',
      icon: FiSmile,
      match: (p) => p.startsWith('/avatar'),
    },
    {
      href: '/notifications',
      label: 'Notifications',
      icon: FiBell,
      badge: pendingCount,
      match: (p) => p.startsWith('/notifications'),
    },
    {
      href: '/profile',
      label: 'Profile',
      icon: FiUser,
      match: (p) => p.startsWith('/profile'),
    },
  ];

  const mobileNavItems: MobileDrawerItem[] = [
    { href: '/', label: 'Home', icon: FiHome, match: (p) => p === '/' },
    { href: '/avatar', label: '3D Avatar Studio', icon: FiSmile, match: (p) => p.startsWith('/avatar') },
    { href: '/notifications', label: 'Notifications', icon: FiBell, badge: pendingCount, match: (p) => p.startsWith('/notifications') },
    { href: '/#features', label: 'Features', icon: FiCompass, match: () => false },
    { href: '/#how-it-works', label: 'How It Works', icon: FiMap, match: () => false },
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
        <nav className={`hh-top-nav-shell${isScrolled ? ' is-scrolled' : ''}`}>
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
              height: isCompact ? 60 : 70,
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
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.2 }}
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                <BrandLogo
                  iconSize={isCompact ? 30 : 34}
                  fontSize={isTiny ? '15px' : 'clamp(16px, 2vw, 19px)'}
                />
              </motion.span>
            </Link>

            {/* Desktop Floating Segmented Pill Nav */}
            {!isCompact && (
              <div
                style={{
                  display: 'flex',
                  flex: 1,
                  minWidth: 0,
                  justifyContent: 'center',
                }}
              >
                <Suspense
                  fallback={
                    <div className="hh-desktop-nav-pill">
                      {navLinks.map(({ href, label }) => (
                        <Link key={href} href={href} className="hh-desktop-nav-link">
                          <span>{label}</span>
                        </Link>
                      ))}
                    </div>
                  }
                >
                  <DesktopNavLinks items={navLinks} />
                </Suspense>
              </div>
            )}

            {/* Right Controls */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                gap: isCompact ? 6 : 10,
                flexShrink: 0,
              }}
            >
              {/* Mobile/Tablet notification bell */}
              {isCompact && (
                <Suspense
                  fallback={
                    <Link href="/notifications" className="hh-mobile-bell" title="Notifications">
                      <FiBell style={{ fontSize: 19 }} />
                    </Link>
                  }
                >
                  <MobileBellLink pendingCount={pendingCount} />
                </Suspense>
              )}

              {/* Desktop Theme Toggle */}
              {!isCompact && <ThemeToggle />}

              {/* User profile (desktop only — mobile already has Profile in BottomNav) or Login */}
              {!isLoading && user ? (
                !isCompact ? (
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
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--ink)',
                        maxWidth: 100,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {user.name || user.email}
                    </span>
                  </Link>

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
                      transition: 'all 0.2s ease',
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
                </div>
                ) : null
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {!isTiny && (
                    <a
                      href="/auth/login"
                      style={{
                        color: 'var(--ink-muted)',
                        textDecoration: 'none',
                        fontSize: isCompact ? 12 : 13,
                        fontWeight: 600,
                        padding: isCompact ? '5px 10px' : '8px 14px',
                        borderRadius: 999,
                        border: '1px solid var(--line)',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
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
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => setMobileOpen(!mobileOpen)}
                  style={{
                    background: mobileOpen ? 'var(--brand-soft)' : 'transparent',
                    border: `1px solid ${mobileOpen ? 'var(--brand-border)' : 'var(--line)'}`,
                    borderRadius: 11,
                    padding: '7px 9px',
                    color: mobileOpen ? 'var(--brand)' : 'var(--ink)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 38,
                    minWidth: 38,
                    transition: 'background 0.2s ease, border-color 0.2s ease, color 0.2s ease',
                  }}
                  aria-label="Toggle navigation menu"
                >
                  {mobileOpen ? <FiX style={{ fontSize: 20 }} /> : <FiMenu style={{ fontSize: 20 }} />}
                </motion.button>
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
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  borderTop: '1px solid var(--line)',
                  padding: '10px clamp(12px, 3.5vw, 20px) 14px',
                  width: '100%',
                  boxSizing: 'border-box',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  maxHeight: 'calc(100svh - 60px)',
                  overflowY: 'auto',
                }}
              >
                <Suspense fallback={null}>
                  <MobileDrawerLinks
                    items={mobileNavItems}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </Suspense>

                <ThemeToggle variant="menu-item" />

                {user ? (
                  <a
                    href="/auth/logout"
                    style={{
                      color: '#ef4444',
                      textDecoration: 'none',
                      fontSize: 'clamp(12px, 3.2vw, 13.5px)',
                      fontWeight: 700,
                      padding: '9px 12px',
                      borderRadius: 11,
                      border: '1px solid rgba(239, 68, 68, 0.28)',
                      background: 'rgba(239, 68, 68, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      marginTop: 2,
                    }}
                  >
                    <FiLogOut style={{ fontSize: 15 }} />
                    <span>Log Out</span>
                  </a>
                ) : (
                  <a
                    href="/auth/login"
                    style={{
                      color: 'var(--brand)',
                      textDecoration: 'none',
                      fontSize: 'clamp(12px, 3.2vw, 13.5px)',
                      fontWeight: 700,
                      padding: '9px 12px',
                      borderRadius: 11,
                      border: '1px solid var(--brand)',
                      background: 'var(--brand-soft)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      marginTop: 2,
                    }}
                  >
                    <FiLogIn style={{ fontSize: 15 }} />
                    <span>Log In</span>
                  </a>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </nav>
      </header>
      {/* Spacer so page content never slips underneath the fixed full-width navbar */}
      <div style={{ height: isCompact ? 60 : 70, width: '100%', flexShrink: 0 }} aria-hidden="true" />
    </>
  );
}
