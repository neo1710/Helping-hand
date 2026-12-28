'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser } from '@auth0/nextjs-auth0/client';
import { FiLock, FiLogIn, FiArrowLeft } from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import { AuthGateSkeleton } from './Skeleton';

interface SignInPromptProps {
  title?: string;
  description?: string;
  returnTo?: string;
  compact?: boolean;
}

export function SignInPrompt({
  title = 'Sign in to continue',
  description = 'Create an account or log in to create goals, track daily habits, customize your companion, and save your progress securely.',
  returnTo,
  compact = false,
}: SignInPromptProps) {
  const pathname = usePathname();
  const target = returnTo || pathname || '/goals';
  const loginHref = `/auth/login?returnTo=${encodeURIComponent(target)}`;

  return (
    <div
      style={{
        maxWidth: compact ? 520 : 560,
        margin: compact ? '16px auto' : 'clamp(24px, 6vw, 56px) auto',
        padding: compact ? 'clamp(18px, 4vw, 28px) clamp(14px, 3.5vw, 22px)' : 'clamp(22px, 5vw, 40px) clamp(16px, 4vw, 28px)',
        background: 'var(--surface)',
        border: '1px solid var(--brand-border)',
        borderRadius: 'var(--card-radius)',
        textAlign: 'center',
        boxShadow: 'var(--card-shadow)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
      }}
    >
      <div
        style={{
          width: 60,
          height: 60,
          borderRadius: 18,
          background: 'var(--brand-soft)',
          border: '1px solid var(--brand-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--brand)',
          fontSize: 26,
          boxShadow: '0 0 24px var(--neon-glow)',
        }}
      >
        <FiLock />
      </div>

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 11.5,
          fontWeight: 800,
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          color: 'var(--brand)',
        }}
      >
        <HiSparkles />
        <span>Account Required</span>
      </div>

      <h2
        style={{
          fontSize: compact ? 'var(--text-h2)' : 'var(--text-h1)',
          fontWeight: 900,
          color: 'var(--ink)',
          letterSpacing: '-0.03em',
          lineHeight: 1.2,
        }}
      >
        {title}
      </h2>

      <p
        style={{
          fontSize: 'var(--text-body)',
          color: 'var(--ink-muted)',
          lineHeight: 1.55,
          maxWidth: 420,
        }}
      >
        {description}
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
        <a
          href={loginHref}
          style={{
            background: 'var(--brand-gradient)',
            color: '#fff',
            textDecoration: 'none',
            padding: '12px 24px',
            borderRadius: 12,
            fontWeight: 800,
            fontSize: 14,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 6px 20px var(--neon-glow)',
            minHeight: 46,
          }}
        >
          <FiLogIn style={{ fontSize: 16 }} />
          <span>Sign In / Sign Up</span>
        </a>

        {!compact && (
          <Link
            href="/"
            style={{
              background: 'transparent',
              color: 'var(--ink-muted)',
              textDecoration: 'none',
              padding: '12px 18px',
              borderRadius: 12,
              fontWeight: 700,
              fontSize: 14,
              border: '1px solid var(--line)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 46,
            }}
          >
            <FiArrowLeft />
            <span>Home</span>
          </Link>
        )}
      </div>
    </div>
  );
}

interface AuthGateProps {
  children: ReactNode;
  title?: string;
  description?: string;
  loadingFallback?: ReactNode;
}

export default function AuthGate({ children, title, description, loadingFallback }: AuthGateProps) {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return <>{loadingFallback || <AuthGateSkeleton />}</>;
  }

  if (!user) {
    return (
      <div style={{ padding: '0 16px' }}>
        <SignInPrompt title={title} description={description} />
      </div>
    );
  }

  return <>{children}</>;
}
