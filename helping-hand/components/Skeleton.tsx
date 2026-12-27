'use client';

import type { CSSProperties } from 'react';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  style?: CSSProperties;
  className?: string;
}

export function Skeleton({
  width = '100%',
  height = 16,
  radius = 10,
  style,
  className = '',
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`hh-skeleton ${className}`}
      style={{
        width,
        height,
        borderRadius: radius,
        flexShrink: 0,
        ...style,
      }}
    />
  );
}

/* ── Dynamic 3D Viewport Skeleton ── */
export function Canvas3DSkeleton({
  height = 'clamp(360px, 50vh, 500px)',
  label = 'Loading 3D view...',
  borderRadius = 24,
}: {
  height?: number | string;
  label?: string;
  borderRadius?: number;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      style={{
        width: '100%',
        height,
        minHeight: 300,
        borderRadius,
        border: '1px solid var(--line)',
        background: 'var(--surface)',
        padding: 18,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Skeleton width={96} height={26} radius={999} />
        <div style={{ display: 'flex', gap: 8 }}>
          <Skeleton width={68} height={26} radius={999} />
          <Skeleton width={32} height={26} radius={10} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <Skeleton width={118} height={118} radius="50%" />
        <Skeleton width={180} height={16} radius={999} />
        <Skeleton width={120} height={12} radius={999} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Skeleton width={210} height={42} radius={999} />
      </div>
    </div>
  );
}

/* ── Goals Grid Skeleton (/goals) ── */
export function GoalCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading goals"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
        gap: 18,
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 20,
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
              <Skeleton width={48} height={48} radius="50%" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <Skeleton width="72%" height={16} />
                <Skeleton width="46%" height={12} />
              </div>
            </div>
            <Skeleton width={64} height={24} radius={999} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Skeleton width={88} height={12} />
              <Skeleton width={42} height={12} />
            </div>
            <Skeleton width="100%" height={8} radius={999} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
            <Skeleton width={110} height={13} />
            <Skeleton width={86} height={32} radius={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Daily Goals Grid Skeleton (/daily-goals) ── */
export function DailyGoalCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading daily goals"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 360px), 1fr))',
        gap: 16,
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 18,
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Skeleton width={44} height={44} radius={14} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Skeleton width={150} height={16} />
                <Skeleton width={96} height={12} />
              </div>
            </div>
            <Skeleton width={56} height={24} radius={999} />
          </div>
          <Skeleton width="100%" height={10} radius={999} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {Array.from({ length: 7 }).map((__, d) => (
              <Skeleton key={d} width="100%" height={28} radius={8} />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <Skeleton width="48%" height={36} radius={10} />
            <Skeleton width="48%" height={36} radius={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Daily Goal Detail Skeleton (/daily-goals/[id]) ── */
export function DailyGoalDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading daily goal" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 20,
          padding: 22,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Skeleton width={54} height={54} radius={16} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skeleton width={200} height={22} />
            <Skeleton width={130} height={13} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Skeleton width={90} height={36} radius={10} />
          <Skeleton width={90} height={36} radius={10} />
        </div>
      </div>

      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 24,
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
        }}
      >
        <Skeleton width={200} height={200} radius="50%" />
        <Skeleton width={160} height={14} />
        <div style={{ display: 'flex', gap: 12 }}>
          <Skeleton width={110} height={42} radius={12} />
          <Skeleton width={110} height={42} radius={12} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={88} radius={16} />
        ))}
      </div>
    </div>
  );
}

/* ── Goal Journey Page Skeleton (/goals/[id]) ── */
export function GoalJourneySkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading goal journey"
      style={{
        maxWidth: 1400,
        margin: '0 auto',
        padding: 'clamp(16px, 3vw, 28px) clamp(14px, 3vw, 24px) 80px',
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
      }}
    >
      <Skeleton width={130} height={18} />
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 22,
          padding: 22,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minWidth: 220 }}>
          <Skeleton width={140} height={22} radius={999} />
          <Skeleton width="62%" height={30} />
          <Skeleton width="42%" height={14} />
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Skeleton width={104} height={40} radius={12} />
          <Skeleton width={104} height={40} radius={12} />
        </div>
      </div>

      <Canvas3DSkeleton height="clamp(420px, 56vh, 560px)" borderRadius={20} label="Loading 3D journey roadmap..." />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
        <Skeleton height={220} radius={20} />
        <Skeleton height={220} radius={20} />
      </div>
    </div>
  );
}

/* ── Profile Skeleton (/profile & /profile/[username]) ── */
export function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading profile"
      style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
          gap: 24,
        }}
      >
        <Canvas3DSkeleton height="clamp(320px, 44vh, 420px)" borderRadius={24} label="Loading profile avatar..." />
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 24,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Skeleton width={68} height={68} radius="50%" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <Skeleton width="55%" height={22} />
              <Skeleton width="35%" height={14} />
            </div>
          </div>
          <Skeleton width="100%" height={46} radius={12} />
          <Skeleton width="100%" height={46} radius={12} />
          <Skeleton width="100%" height={84} radius={12} />
          <Skeleton width="52%" height={44} radius={12} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={92} radius={16} />
        ))}
      </div>
    </div>
  );
}

/* ── Notifications Skeleton (/notifications) ── */
export function NotificationsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading notifications" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 16,
            padding: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 200 }}>
            <Skeleton width={44} height={44} radius="50%" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <Skeleton width="64%" height={15} />
              <Skeleton width="42%" height={12} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Skeleton width={82} height={36} radius={10} />
            <Skeleton width={76} height={36} radius={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Generic Centered Form / Page Gate Skeleton ── */
export function AuthGateSkeleton() {
  return (
    <div
      role="status"
      aria-label="Checking sign-in status"
      style={{
        maxWidth: 720,
        margin: '48px auto',
        padding: '0 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      <Skeleton width="45%" height={32} />
      <Skeleton width="72%" height={16} />
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 22,
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <Skeleton height={48} radius={12} />
        <Skeleton height={48} radius={12} />
        <Skeleton height={110} radius={14} />
        <Skeleton width="40%" height={46} radius={12} />
      </div>
    </div>
  );
}
