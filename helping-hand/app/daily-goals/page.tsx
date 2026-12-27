'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiPlus,
  FiCheckCircle,
  FiZap,
  FiRepeat,
  FiClock,
  FiAlertCircle,
} from 'react-icons/fi';
import { useUser } from '@auth0/nextjs-auth0/client';
import Navbar from '@/components/Navbar';
import DailyGoalCard from '@/components/daily-goals/DailyGoalCard';
import DailyGoalModal, { DailyGoalFormValues } from '@/components/daily-goals/DailyGoalModal';
import { DAILY_GOAL_STARTERS, getDailyGoalIconOption } from '@/components/daily-goals/dailyGoalIcons';
import { DailyGoalCardsSkeleton } from '@/components/Skeleton';
import { SignInPrompt } from '@/components/AuthGate';
import type { DailyGoalDTO } from '@/lib/dailyGoalServer';
import { formatReadableDate, getLocalDateKey, formatAmount } from '@/lib/dailyGoalUtils';

type FilterTab = 'active' | 'completed' | 'paused';

export default function DailyGoalsPage() {
  const { user, isLoading: authLoading } = useUser();
  const [dateKey, setDateKey] = useState<string>('');
  const [goals, setGoals] = useState<DailyGoalDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [modalInitialValues, setModalInitialValues] = useState<Partial<DailyGoalFormValues> | undefined>(undefined);
  const [modalKey, setModalKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3000);
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    const today = getLocalDateKey();
    fetch(`/api/daily-goals?date=${encodeURIComponent(today)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        setDateKey(today);
        if (!res.ok) {
          setError(data.error || 'Failed to load daily goals.');
        } else {
          setGoals(data.dailyGoals || []);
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
  }, [user, authLoading]);

  const summary = useMemo(() => {
    const activeGoals = goals.filter((g) => g.status === 'active');
    const completedToday = activeGoals.filter((g) => g.todayLog.completed).length;
    const totalActive = activeGoals.length;
    const bestActiveStreak = activeGoals.reduce((max, g) => Math.max(max, g.currentStreak), 0);
    return {
      completedToday,
      totalActive,
      remainingToday: Math.max(0, totalActive - completedToday),
      bestActiveStreak,
      pct: totalActive > 0 ? Math.round((completedToday / totalActive) * 100) : 0,
    };
  }, [goals]);

  const filteredGoals = useMemo(() => {
    if (filterTab === 'completed') {
      return goals.filter((g) => g.status === 'active' && g.todayLog.completed);
    }
    if (filterTab === 'paused') {
      return goals.filter((g) => g.status === 'paused');
    }
    return goals.filter((g) => g.status === 'active');
  }, [goals, filterTab]);

  const openCreateModal = (starter?: Partial<DailyGoalFormValues>) => {
    setModalMode('create');
    setEditingGoalId(null);
    setModalInitialValues(starter);
    setModalKey((k) => k + 1);
    setModalOpen(true);
  };

  const openEditModal = (goal: DailyGoalDTO) => {
    setModalMode('edit');
    setEditingGoalId(goal._id);
    setModalInitialValues({
      title: goal.title,
      description: goal.description,
      target: goal.target,
      unit: goal.unit,
      icon: goal.icon,
    });
    setModalKey((k) => k + 1);
    setModalOpen(true);
  };

  const handleModalSubmit = async (values: DailyGoalFormValues) => {
    const dk = dateKey || getLocalDateKey();
    setSubmitting(true);
    try {
      if (modalMode === 'create') {
        const res = await fetch('/api/daily-goals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...values, date: dk }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create daily goal.');
        setGoals((prev) => [data.dailyGoal, ...prev]);
        setFilterTab('active');
        setModalOpen(false);
        showToast(`Created "${values.title}"!`);
      } else if (editingGoalId) {
        const res = await fetch(`/api/daily-goals/${editingGoalId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...values, date: dk }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update daily goal.');
        setGoals((prev) =>
          prev.map((g) => (g._id === editingGoalId ? data.dailyGoal : g))
        );
        setModalOpen(false);
        showToast(`Updated "${values.title}".`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogAction = async (
    goalId: string,
    payload: { action: 'add' | 'complete' | 'undo' | 'reset'; amount?: number; note?: string; entryId?: string }
  ) => {
    const dk = dateKey || getLocalDateKey();
    const prevGoal = goals.find((g) => g._id === goalId);
    setBusyId(goalId);
    try {
      const res = await fetch(`/api/daily-goals/${goalId}/log`, {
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
      setGoals((prev) => prev.map((g) => (g._id === goalId ? updated : g)));

      if (prevGoal && !prevGoal.todayLog.completed && updated.todayLog.completed) {
        showToast(`Completed "${updated.title}"! Streak: ${updated.currentStreak}d`);
      }
    } catch {
      showToast('Network error updating progress.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePause = async (goal: DailyGoalDTO) => {
    const dk = dateKey || getLocalDateKey();
    const nextStatus = goal.status === 'paused' ? 'active' : 'paused';
    setBusyId(goal._id);
    try {
      const res = await fetch(`/api/daily-goals/${goal._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, date: dk }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update status.', 'error');
        return;
      }
      setGoals((prev) => prev.map((g) => (g._id === goal._id ? data.dailyGoal : g)));
      showToast(nextStatus === 'paused' ? `Paused "${goal.title}".` : `Resumed "${goal.title}".`);
    } catch {
      showToast('Network error updating status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (goalId: string) => {
    const goal = goals.find((g) => g._id === goalId);
    setBusyId(goalId);
    try {
      const res = await fetch(`/api/daily-goals/${goalId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to delete daily goal.', 'error');
        return;
      }
      setGoals((prev) => prev.filter((g) => g._id !== goalId));
      showToast(goal ? `Deleted "${goal.title}".` : 'Daily goal deleted.');
    } catch {
      showToast('Network error deleting daily goal.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'active', label: 'Active', count: goals.filter((g) => g.status === 'active').length },
    {
      id: 'completed',
      label: 'Completed Today',
      count: goals.filter((g) => g.status === 'active' && g.todayLog.completed).length,
    },
    { id: 'paused', label: 'Paused', count: goals.filter((g) => g.status === 'paused').length },
  ];

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', background: 'transparent' }}>
        <Navbar />
        <main style={{ maxWidth: 1120, margin: '0 auto', padding: 'clamp(16px, 3vw, 32px) clamp(14px, 3vw, 24px)' }}>
          <DailyGoalCardsSkeleton count={3} />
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
            title="Sign in to track daily goals"
            description="Log in to create recurring habits, start focus timers, build streaks, and save your daily logs."
            returnTo="/daily-goals"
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
          maxWidth: 1440,
          margin: '0 auto',
          padding: 'clamp(20px, 3vw, 40px) clamp(16px, 3vw, 44px) 80px',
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

        {/* Header Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 24,
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <motion.div initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--brand)',
                background: 'var(--brand-soft)',
                border: '1px solid var(--brand-border)',
                padding: '4px 11px',
                borderRadius: 999,
                marginBottom: 8,
              }}
            >
              <FiRepeat style={{ fontSize: 12 }} />
              <span>{dateKey ? formatReadableDate(dateKey) : 'Today'}</span>
            </div>
            <h1
              style={{
                fontSize: 'clamp(26px, 5vw, 40px)',
                fontWeight: 800,
                color: 'var(--ink)',
                letterSpacing: '-1px',
                marginBottom: 5,
              }}
            >
              Daily Goals
            </h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'clamp(14px, 2vw, 16px)' }}>
              Private repeating targets that reset fresh every day—build streaks through consistency.
            </p>
          </motion.div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => openCreateModal()}
            style={{
              background: 'var(--brand-gradient)',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              padding: '12px 20px',
              fontWeight: 700,
              fontSize: 14,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 6px 22px var(--neon-glow)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              minHeight: 44,
            }}
          >
            <FiPlus style={{ fontSize: 17 }} />
            <span>New Daily Goal</span>
          </motion.button>
        </div>

        {/* Summary Stats Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 14,
            marginBottom: 24,
          }}
        >
          <div style={summaryCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>Completed Today</span>
              <FiCheckCircle style={{ fontSize: 17, color: 'var(--success)' }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.5px' }}>
              {summary.completedToday}
              <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink-subtle)' }}>
                {' '}
                / {summary.totalActive}
              </span>
            </div>
            <div
              style={{
                marginTop: 10,
                width: '100%',
                height: 6,
                borderRadius: 999,
                background: 'var(--surface-raised)',
                overflow: 'hidden',
              }}
            >
              <motion.div
                initial={false}
                animate={{ width: `${summary.pct}%` }}
                transition={{ duration: 0.35 }}
                style={{
                  height: '100%',
                  borderRadius: 999,
                  background:
                    summary.pct === 100 && summary.totalActive > 0
                      ? 'var(--success)'
                      : 'var(--brand-gradient)',
                }}
              />
            </div>
          </div>

          <div style={summaryCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>Top Active Streak</span>
              <FiZap style={{ fontSize: 17, color: 'var(--warning)' }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.5px' }}>
              {summary.bestActiveStreak}
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-subtle)' }}>
                {' '}
                {summary.bestActiveStreak === 1 ? 'day' : 'days'}
              </span>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--ink-subtle)', marginTop: 8 }}>
              Longest ongoing streak across active habits
            </p>
          </div>

          <div style={summaryCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>Remaining Today</span>
              <FiClock style={{ fontSize: 17, color: 'var(--brand)' }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.5px' }}>
              {summary.remainingToday}
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--ink-subtle)', marginTop: 8 }}>
              {summary.totalActive === 0
                ? 'Add your first daily goal to start'
                : summary.remainingToday === 0
                ? 'All daily goals complete today!'
                : 'Keep going—resets at midnight'}
            </p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 20,
            flexWrap: 'wrap',
          }}
        >
          {tabs.map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: active ? '1px solid var(--brand)' : '1px solid var(--line)',
                  background: active ? 'var(--brand-soft)' : 'var(--surface)',
                  color: active ? 'var(--brand)' : 'var(--ink-muted)',
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <span>{tab.label}</span>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: active ? 'var(--brand)' : 'var(--surface-raised)',
                    color: active ? '#fff' : 'var(--ink-subtle)',
                  }}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Error banner */}
        {error && (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 14,
              background: 'rgba(248, 113, 113, 0.12)',
              border: '1px solid rgba(248, 113, 113, 0.35)',
              color: 'var(--danger)',
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <FiAlertCircle style={{ fontSize: 18, flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Loading skeleton */}
        {loading ? (
          <DailyGoalCardsSkeleton count={3} />
        ) : goals.length === 0 ? (
          /* First-time Empty State with Starter Templates */
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 22,
              padding: 'clamp(28px, 5vw, 48px) clamp(20px, 4vw, 36px)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: 'var(--brand-soft)',
                color: 'var(--brand)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <FiRepeat style={{ fontSize: 26 }} />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)', marginBottom: 8 }}>
              Build your daily rhythm
            </h2>
            <p
              style={{
                color: 'var(--ink-muted)',
                fontSize: 14.5,
                maxWidth: 460,
                margin: '0 auto 28px',
                lineHeight: 1.55,
              }}
            >
              Start with a simple repeating habit. Log progress throughout the day or mark it complete in one click.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 12,
                maxWidth: 780,
                margin: '0 auto 24px',
                textAlign: 'left',
              }}
            >
              {DAILY_GOAL_STARTERS.map((starter) => {
                const iconOpt = getDailyGoalIconOption(starter.icon);
                const Icon = iconOpt.Icon;
                return (
                  <button
                    key={starter.title}
                    type="button"
                    onClick={() => openCreateModal(starter)}
                    style={{
                      background: 'var(--surface-raised)',
                      border: '1px solid var(--line)',
                      borderRadius: 14,
                      padding: 16,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: iconOpt.softBg,
                        color: iconOpt.accent,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon style={{ fontSize: 17 }} />
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>
                      {starter.title}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand)' }}>
                      {formatAmount(starter.target)} {starter.unit} / day
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-subtle)' }}>
                      {starter.description}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => openCreateModal()}
              style={{
                background: 'var(--brand-gradient)',
                color: '#fff',
                border: 'none',
                borderRadius: 12,
                padding: '11px 22px',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 6px 20px var(--neon-glow)',
              }}
            >
              <FiPlus style={{ fontSize: 16 }} />
              <span>Create Custom Daily Goal</span>
            </button>
          </motion.div>
        ) : filteredGoals.length === 0 ? (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 18,
              padding: '38px 24px',
              textAlign: 'center',
              color: 'var(--ink-muted)',
              fontSize: 14.5,
            }}
          >
            {filterTab === 'completed'
              ? 'No daily goals completed yet today. Pick one from Active and get started!'
              : filterTab === 'paused'
              ? 'No paused daily goals right now.'
              : 'All your daily goals are currently paused.'}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 380px), 1fr))',
              gap: 16,
              alignItems: 'start',
            }}
          >
            <AnimatePresence mode="popLayout">
              {filteredGoals.map((goal) => (
                <DailyGoalCard
                  key={goal._id}
                  goal={goal}
                  busy={busyId === goal._id}
                  onLogAction={handleLogAction}
                  onEdit={openEditModal}
                  onTogglePause={handleTogglePause}
                  onDelete={handleDelete}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      <DailyGoalModal
        key={modalKey}
        isOpen={modalOpen}
        mode={modalMode}
        initialValues={modalInitialValues}
        submitting={submitting}
        onClose={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}

const summaryCardStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 16,
  padding: '16px 18px',
  boxShadow: 'var(--card-shadow)',
};
