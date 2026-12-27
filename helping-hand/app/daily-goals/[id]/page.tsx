'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft,
  FiCheck,
  FiCheckCircle,
  FiEdit2,
  FiPause,
  FiPlay,
  FiTrash2,
  FiRotateCcw,
  FiZap,
  FiAward,
  FiCalendar,
  FiPlus,
  FiAlertCircle,
  FiClock,
} from 'react-icons/fi';
import { useUser } from '@auth0/nextjs-auth0/client';
import Navbar from '@/components/Navbar';
import DailyGoalTimer from '@/components/daily-goals/DailyGoalTimer';
import DailyGoalModal, { DailyGoalFormValues } from '@/components/daily-goals/DailyGoalModal';
import { getDailyGoalIconOption } from '@/components/daily-goals/dailyGoalIcons';
import { DailyGoalDetailSkeleton } from '@/components/Skeleton';
import { SignInPrompt } from '@/components/AuthGate';
import type { DailyGoalDTO, DailyGoalDayStatusDTO } from '@/lib/dailyGoalServer';
import {
  formatAmount,
  formatReadableDate,
  formatShortDate,
  getLocalDateKey,
  getQuickIncrements,
  isTimeUnit,
} from '@/lib/dailyGoalUtils';

export default function DailyGoalDetailPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '100vh', background: 'transparent' }}>
          <Navbar />
          <main style={{ maxWidth: 1080, margin: '0 auto', padding: '32px 24px' }}>
            <DailyGoalDetailSkeleton />
          </main>
        </div>
      }
    >
      <DailyGoalDetailContent />
    </Suspense>
  );
}

function DailyGoalDetailContent() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';
  const router = useRouter();
  const { user, isLoading: authLoading } = useUser();

  const [dateKey, setDateKey] = useState<string>('');
  const [goal, setGoal] = useState<DailyGoalDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [selectedDay, setSelectedDay] = useState<DailyGoalDayStatusDTO | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKey, setModalKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    const today = getLocalDateKey();
    fetch(`/api/daily-goals/${encodeURIComponent(id)}?date=${encodeURIComponent(today)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        setDateKey(today);
        if (!res.ok) {
          setError(data.error || 'Daily goal not found.');
        } else {
          setGoal(data.dailyGoal);
        }
      })
      .catch(() => {
        if (!active) return;
        setDateKey(today);
        setError('Failed to connect to daily goals service.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, user, authLoading]);

  const handleLogAction = useCallback(
    async (payload: {
      action: 'add' | 'complete' | 'undo' | 'reset';
      amount?: number;
      note?: string;
      entryId?: string;
    }) => {
      const dk = dateKey || getLocalDateKey();
      setBusy(true);
      try {
        const prevCompleted = goal?.todayLog.completed ?? false;
        const res = await fetch(`/api/daily-goals/${encodeURIComponent(id)}/log`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, date: dk }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Could not update progress.', 'error');
          return;
        }
        const updated: DailyGoalDTO = data.dailyGoal;
        setGoal(updated);
        if (!prevCompleted && updated.todayLog.completed) {
          showToast(`Completed "${updated.title}"! Streak: ${updated.currentStreak}d`);
        } else if (payload.action === 'add' && payload.amount) {
          showToast(`Logged +${formatAmount(payload.amount)} ${updated.unit}`);
        } else if (payload.action === 'undo') {
          showToast('Removed log entry.');
        } else if (payload.action === 'reset') {
          showToast("Reset today's progress.");
        }
      } catch {
        showToast('Network error updating progress.', 'error');
      } finally {
        setBusy(false);
      }
    },
    [id, dateKey, goal, showToast]
  );

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    const note = customNote.trim();
    setCustomAmount('');
    setCustomNote('');
    await handleLogAction({ action: 'add', amount: val, note });
  };

  const handleEditSubmit = async (values: DailyGoalFormValues) => {
    const dk = dateKey || getLocalDateKey();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/daily-goals/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, date: dk }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update daily goal.');
      setGoal(data.dailyGoal);
      setModalOpen(false);
      showToast(`Updated "${values.title}".`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePause = async () => {
    if (!goal) return;
    const dk = dateKey || getLocalDateKey();
    const nextStatus = goal.status === 'paused' ? 'active' : 'paused';
    setBusy(true);
    try {
      const res = await fetch(`/api/daily-goals/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, date: dk }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update status.', 'error');
        return;
      }
      setGoal(data.dailyGoal);
      showToast(nextStatus === 'paused' ? 'Goal paused.' : 'Goal resumed.');
    } catch {
      showToast('Network error updating status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/daily-goals/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        showToast(data.error || 'Failed to delete daily goal.', 'error');
        return;
      }
      router.push('/daily-goals');
    } catch {
      showToast('Network error deleting daily goal.', 'error');
      setBusy(false);
    }
  };

  const iconOpt = getDailyGoalIconOption(goal?.icon);
  const GoalIcon = iconOpt.Icon;
  const hasTimer = goal ? isTimeUnit(goal.unit) : false;
  const last30 = goal?.last30Days ?? goal?.last7Days ?? [];
  const completedIn30 = last30.filter((d) => d.completed).length;
  const quickIncrements = goal ? getQuickIncrements(goal.target) : [];
  const pct =
    goal && goal.target > 0
      ? Math.min(100, Math.round((goal.todayLog.completedAmount / goal.target) * 100))
      : 0;

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent' }}>
        <Navbar />
        <main style={{ maxWidth: 1080, margin: '0 auto', padding: '32px 24px' }}>
          <DailyGoalDetailSkeleton />
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent' }}>
        <Navbar />
        <div style={{ padding: '0 16px' }}>
          <SignInPrompt
            title="Sign in to view this daily goal"
            description="Daily goals are private to your account. Sign in to track your streaks and focus timer."
            returnTo={`/daily-goals/${id}`}
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <Navbar />

      <main
        style={{
          maxWidth: 1080,
          margin: '0 auto',
          padding: 'clamp(20px, 3vw, 36px) clamp(16px, 3vw, 36px) 80px',
          boxSizing: 'border-box',
        }}
      >
        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              style={{
                position: 'fixed',
                top: 84,
                right: 24,
                zIndex: 1300,
                padding: '11px 16px',
                borderRadius: 12,
                background:
                  toast.type === 'error'
                    ? 'rgba(220, 38, 38, 0.94)'
                    : 'rgba(16, 185, 129, 0.94)',
                color: '#fff',
                fontSize: 13.5,
                fontWeight: 700,
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {toast.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Back Link */}
        <div style={{ marginBottom: 18 }}>
          <Link
            href="/daily-goals"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 13.5,
              fontWeight: 600,
              color: 'var(--ink-muted)',
              textDecoration: 'none',
            }}
          >
            <FiArrowLeft style={{ fontSize: 15 }} />
            <span>Back to Daily Goals</span>
          </Link>
        </div>

        {loading ? (
          <DailyGoalDetailSkeleton />
        ) : error || !goal ? (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 18,
              padding: 36,
              textAlign: 'center',
            }}
          >
            <FiAlertCircle style={{ fontSize: 30, color: 'var(--danger)', marginBottom: 10 }} />
            <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)', marginBottom: 8 }}>
              {error || 'Daily goal not found'}
            </h2>
            <Link
              href="/daily-goals"
              style={{
                color: 'var(--brand)',
                fontWeight: 700,
                textDecoration: 'none',
                fontSize: 14,
              }}
            >
              Return to Daily Goals
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Header Card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    background: goal.todayLog.completed ? 'rgba(16, 185, 129, 0.16)' : iconOpt.softBg,
                    color: goal.todayLog.completed ? 'var(--success)' : iconOpt.accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: `1px solid ${goal.todayLog.completed ? 'rgba(16, 185, 129, 0.35)' : 'var(--line)'}`,
                  }}
                >
                  {goal.todayLog.completed ? (
                    <FiCheckCircle style={{ fontSize: 25 }} />
                  ) : (
                    <GoalIcon style={{ fontSize: 25 }} />
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h1
                      style={{
                        fontSize: 'clamp(24px, 4vw, 34px)',
                        fontWeight: 800,
                        color: 'var(--ink)',
                        letterSpacing: '-0.8px',
                      }}
                    >
                      {goal.title}
                    </h1>
                    {hasTimer && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11.5,
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'var(--brand-soft)',
                          border: '1px solid var(--brand-border)',
                          color: 'var(--brand)',
                        }}
                      >
                        <FiClock style={{ fontSize: 11 }} />
                        Timer Mode
                      </span>
                    )}
                    {goal.status === 'paused' && (
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'rgba(245, 158, 11, 0.14)',
                          color: 'var(--warning)',
                        }}
                      >
                        Paused
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginTop: 3 }}>
                    Daily target:{' '}
                    <strong style={{ color: 'var(--ink)' }}>
                      {formatAmount(goal.target)} {goal.unit}
                    </strong>{' '}
                    · {dateKey ? formatReadableDate(dateKey) : 'Today'}
                  </p>
                  {goal.description && (
                    <p style={{ fontSize: 13.5, color: 'var(--ink-subtle)', marginTop: 2 }}>
                      {goal.description}
                    </p>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setModalKey((k) => k + 1);
                    setModalOpen(true);
                  }}
                  style={headerBtnStyle}
                >
                  <FiEdit2 style={{ fontSize: 14 }} />
                  <span>Edit</span>
                </button>
                <button type="button" disabled={busy} onClick={handleTogglePause} style={headerBtnStyle}>
                  {goal.status === 'paused' ? <FiPlay style={{ fontSize: 14 }} /> : <FiPause style={{ fontSize: 14 }} />}
                  <span>{goal.status === 'paused' ? 'Resume' : 'Pause'}</span>
                </button>
                {!confirmDelete ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDelete(true)}
                    style={{ ...headerBtnStyle, color: 'var(--danger)' }}
                  >
                    <FiTrash2 style={{ fontSize: 14 }} />
                    <span>Delete</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    style={{
                      ...headerBtnStyle,
                      background: 'rgba(248, 113, 113, 0.16)',
                      borderColor: 'rgba(248, 113, 113, 0.45)',
                      color: 'var(--danger)',
                    }}
                  >
                    <FiTrash2 style={{ fontSize: 14 }} />
                    <span>Confirm Delete</span>
                  </button>
                )}
              </div>
            </div>

            {/* Dynamic Primary Workspace: Timer (for time units) OR Counter Tracker */}
            {hasTimer ? (
              <DailyGoalTimer
                goal={goal}
                dateKey={dateKey || getLocalDateKey()}
                busy={busy}
                onSaveSession={(amount, note) =>
                  handleLogAction({ action: 'add', amount, note })
                }
                onCompleteGoal={(note) =>
                  handleLogAction({ action: 'complete', note })
                }
              />
            ) : (
              <CounterTrackerCard
                goal={goal}
                pct={pct}
                busy={busy}
                quickIncrements={quickIncrements}
                onLogAction={handleLogAction}
              />
            )}

            {/* Stats Row (Persistent Streak + 30-Day Summary) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: 14,
              }}
            >
              <div style={statCardStyle}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-muted)' }}>Current Streak</span>
                  <FiZap style={{ fontSize: 16, color: 'var(--warning)' }} />
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--ink)' }}>
                  {goal.currentStreak}{' '}
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-subtle)' }}>
                    {goal.currentStreak === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--ink-subtle)', marginTop: 4 }}>
                  Tracked permanently (no 30-day cap)
                </p>
              </div>

              <div style={statCardStyle}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-muted)' }}>Best Streak</span>
                  <FiAward style={{ fontSize: 16, color: 'var(--brand)' }} />
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--ink)' }}>
                  {goal.bestStreak}{' '}
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-subtle)' }}>
                    {goal.bestStreak === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--ink-subtle)', marginTop: 4 }}>
                  All-time personal record
                </p>
              </div>

              <div style={statCardStyle}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-muted)' }}>Last 30 Days</span>
                  <FiCalendar style={{ fontSize: 16, color: 'var(--success)' }} />
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--ink)' }}>
                  {completedIn30}
                  <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-subtle)' }}>
                    {' '}
                    / {last30.length || 30}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--ink-subtle)', marginTop: 4 }}>
                  {last30.length > 0 ? `${Math.round((completedIn30 / last30.length) * 100)}% completion rate` : 'No history yet'}
                </p>
              </div>
            </div>

            {/* Two-Column Bottom Section: 30-Day Activity + Manual Log / Today's Entries */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
                gap: 16,
                alignItems: 'start',
              }}
            >
              {/* 30-Day Activity Grid */}
              <div style={panelCardStyle}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 14,
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--ink)' }}>
                      30-Day Activity
                    </h2>
                    <p style={{ fontSize: 12, color: 'var(--ink-subtle)', marginTop: 2 }}>
                      Detailed logs kept for the last 30 days; streak counts persist forever.
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
                    gap: 6,
                  }}
                >
                  {last30.map((day) => {
                    const hasPartial = !day.completed && day.completedAmount > 0;
                    const isSelected = selectedDay?.dateKey === day.dateKey;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        title={`${formatShortDate(day.dateKey)}: ${day.completed ? 'Completed' : hasPartial ? `${formatAmount(day.completedAmount)} ${goal.unit}` : 'No log'}`}
                        style={{
                          aspectRatio: '1',
                          borderRadius: 8,
                          border: isSelected
                            ? '2px solid var(--ink)'
                            : day.isToday
                            ? '1.5px solid var(--brand)'
                            : hasPartial
                            ? '1px solid var(--brand-border)'
                            : '1px solid var(--line)',
                          background: day.completed
                            ? 'var(--success)'
                            : hasPartial
                            ? 'var(--brand-soft)'
                            : 'var(--surface-raised)',
                          color: day.completed ? '#fff' : hasPartial ? 'var(--brand)' : 'var(--ink-subtle)',
                          fontSize: 10.5,
                          fontWeight: day.isToday ? 800 : 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 0,
                        }}
                      >
                        {day.dayNumber}
                      </button>
                    );
                  })}
                </div>

                {selectedDay && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: 'var(--surface-raised)',
                      border: '1px solid var(--line)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12.5,
                    }}
                  >
                    <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
                      {formatReadableDate(selectedDay.dateKey)}
                    </span>
                    <span
                      style={{
                        fontWeight: 700,
                        color: selectedDay.completed
                          ? 'var(--success)'
                          : selectedDay.completedAmount > 0
                          ? 'var(--brand)'
                          : 'var(--ink-subtle)',
                      }}
                    >
                      {selectedDay.completed
                        ? `Completed (${formatAmount(selectedDay.completedAmount)} ${goal.unit})`
                        : selectedDay.completedAmount > 0
                        ? `${formatAmount(selectedDay.completedAmount)} ${goal.unit}`
                        : 'Not logged'}
                    </span>
                  </div>
                )}

                <div
                  style={{
                    marginTop: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    fontSize: 11.5,
                    color: 'var(--ink-subtle)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--success)' }} />
                    Completed
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--brand-soft)', border: '1px solid var(--brand-border)' }} />
                    Partial
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--surface-raised)', border: '1px solid var(--line)' }} />
                    None
                  </span>
                </div>
              </div>

              {/* Manual Log + Today's Session History */}
              <div style={panelCardStyle}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8 }}>
                  <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--ink)' }}>
                    {hasTimer ? 'Manual Log & Today’s Sessions' : 'Log With Note & History'}
                  </h2>
                  {goal.todayLog.entries.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleLogAction({ action: 'reset' })}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--ink-subtle)',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: busy ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <FiRotateCcw style={{ fontSize: 12 }} />
                      Reset Today
                    </button>
                  )}
                </div>

                {/* Manual add form */}
                <form
                  onSubmit={handleManualSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}
                >
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder={`Amount (${goal.unit})`}
                      disabled={busy || goal.status === 'paused'}
                      style={{
                        width: 130,
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--line-strong)',
                        background: 'var(--surface-raised)',
                        color: 'var(--ink)',
                        fontSize: 13.5,
                        outline: 'none',
                      }}
                    />
                    <input
                      type="text"
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Optional note..."
                      maxLength={200}
                      disabled={busy || goal.status === 'paused'}
                      style={{
                        flex: 1,
                        minWidth: 140,
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--line)',
                        background: 'var(--surface-raised)',
                        color: 'var(--ink)',
                        fontSize: 13.5,
                        outline: 'none',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={busy || goal.status === 'paused' || !customAmount || Number(customAmount) <= 0}
                      style={{
                        padding: '9px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--brand-border)',
                        background: 'var(--brand-soft)',
                        color: 'var(--brand)',
                        fontSize: 13,
                        fontWeight: 700,
                        cursor:
                          busy || goal.status === 'paused' || !customAmount || Number(customAmount) <= 0
                            ? 'not-allowed'
                            : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        opacity: !customAmount || Number(customAmount) <= 0 ? 0.5 : 1,
                      }}
                    >
                      <FiPlus style={{ fontSize: 14 }} />
                      Add
                    </button>
                  </div>
                  {hasTimer && !goal.todayLog.completed && goal.status === 'active' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {quickIncrements.map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          disabled={busy}
                          onClick={() => handleLogAction({ action: 'add', amount: inc })}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 8,
                            border: '1px solid var(--line)',
                            background: 'var(--surface-raised)',
                            color: 'var(--ink-muted)',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: busy ? 'not-allowed' : 'pointer',
                          }}
                        >
                          +{formatAmount(inc)} {goal.unit}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleLogAction({ action: 'complete' })}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 8,
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          background: 'rgba(16, 185, 129, 0.12)',
                          color: 'var(--success)',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <FiCheck style={{ fontSize: 12 }} />
                        Mark Complete
                      </button>
                    </div>
                  )}
                </form>

                {/* Entries list */}
                {goal.todayLog.entries.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--ink-subtle)', padding: '12px 0' }}>
                    No entries logged yet today.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 240, overflowY: 'auto' }}>
                    {goal.todayLog.entries.map((entry) => (
                      <div
                        key={entry._id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '8px 11px',
                          borderRadius: 10,
                          background: 'var(--surface-raised)',
                          border: '1px solid var(--line)',
                          fontSize: 13,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span style={{ fontWeight: 700, color: 'var(--brand)', whiteSpace: 'nowrap' }}>
                            +{formatAmount(entry.amount)} {goal.unit}
                          </span>
                          {entry.note && (
                            <span
                              style={{
                                color: 'var(--ink-muted)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {entry.note}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          <span style={{ fontSize: 11.5, color: 'var(--ink-subtle)' }}>
                            {new Date(entry.loggedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleLogAction({ action: 'undo', entryId: entry._id })}
                            aria-label="Delete log entry"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--ink-subtle)',
                              cursor: busy ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              padding: 2,
                            }}
                          >
                            <FiTrash2 style={{ fontSize: 13 }} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {goal && (
        <DailyGoalModal
          key={modalKey}
          isOpen={modalOpen}
          mode="edit"
          initialValues={{
            title: goal.title,
            description: goal.description,
            target: goal.target,
            unit: goal.unit,
            icon: goal.icon,
          }}
          submitting={submitting}
          onClose={() => setModalOpen(false)}
          onSubmit={handleEditSubmit}
        />
      )}
    </div>
  );
}

function CounterTrackerCard({
  goal,
  pct,
  busy,
  quickIncrements,
  onLogAction,
}: {
  goal: DailyGoalDTO;
  pct: number;
  busy: boolean;
  quickIncrements: number[];
  onLogAction: (payload: {
    action: 'add' | 'complete' | 'undo' | 'reset';
    amount?: number;
    note?: string;
    entryId?: string;
  }) => Promise<void>;
}) {
  const completed = goal.todayLog.completed;
  const size = 216;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, pct / 100));

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: completed ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid var(--line)',
        borderRadius: 24,
        padding: 'clamp(22px, 4vw, 32px)',
        boxShadow: completed ? '0 12px 36px rgba(16, 185, 129, 0.14)' : 'var(--card-shadow)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 20,
      }}
    >
      <div style={{ position: 'relative', width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-raised)" strokeWidth={strokeWidth} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={completed ? 'var(--success)' : 'var(--brand)'}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.35s ease' }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          <span
            style={{
              fontSize: 36,
              fontWeight: 800,
              color: completed ? 'var(--success)' : 'var(--ink)',
              lineHeight: 1.05,
            }}
          >
            {formatAmount(goal.todayLog.completedAmount)}
          </span>
          <span style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginTop: 4, fontWeight: 600 }}>
            / {formatAmount(goal.target)} {goal.unit}
          </span>
          <span style={{ fontSize: 12, fontWeight: 800, color: completed ? 'var(--success)' : 'var(--brand)', marginTop: 6 }}>
            {completed ? 'Completed!' : `${pct}%`}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        {quickIncrements.map((inc) => (
          <button
            key={inc}
            type="button"
            disabled={busy || goal.status === 'paused'}
            onClick={() => onLogAction({ action: 'add', amount: inc })}
            style={{
              padding: '10px 18px',
              borderRadius: 12,
              border: '1px solid var(--line-strong)',
              background: 'var(--surface-raised)',
              color: 'var(--ink)',
              fontSize: 14,
              fontWeight: 700,
              cursor: busy || goal.status === 'paused' ? 'not-allowed' : 'pointer',
            }}
          >
            +{formatAmount(inc)} {goal.unit}
          </button>
        ))}

        {completed ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onLogAction({ action: 'undo' })}
            style={{
              padding: '10px 18px',
              borderRadius: 12,
              border: '1px solid rgba(16, 185, 129, 0.4)',
              background: 'rgba(16, 185, 129, 0.14)',
              color: 'var(--success)',
              fontSize: 14,
              fontWeight: 700,
              cursor: busy ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <FiRotateCcw style={{ fontSize: 14 }} />
            Undo Last
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || goal.status === 'paused'}
            onClick={() => onLogAction({ action: 'complete' })}
            style={{
              padding: '10px 20px',
              borderRadius: 12,
              border: 'none',
              background: 'var(--brand-gradient)',
              color: '#fff',
              fontSize: 14,
              fontWeight: 700,
              cursor: busy || goal.status === 'paused' ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 6px 18px var(--neon-glow)',
            }}
          >
            <FiCheck style={{ fontSize: 16 }} />
            Mark Complete
          </button>
        )}
      </div>
    </div>
  );
}

const headerBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 13px',
  borderRadius: 10,
  border: '1px solid var(--line)',
  background: 'var(--surface)',
  color: 'var(--ink-muted)',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const statCardStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 16,
  padding: '16px 18px',
  boxShadow: 'var(--card-shadow)',
};

const panelCardStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 18,
  padding: '18px 20px',
  boxShadow: 'var(--card-shadow)',
};
