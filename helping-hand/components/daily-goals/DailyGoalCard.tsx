'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiCheck,
  FiCheckCircle,
  FiMoreVertical,
  FiEdit2,
  FiPause,
  FiPlay,
  FiTrash2,
  FiRotateCcw,
  FiChevronDown,
  FiChevronUp,
  FiPlus,
  FiAward,
  FiZap,
  FiArrowRight,
} from 'react-icons/fi';
import type { DailyGoalDTO } from '@/lib/dailyGoalServer';
import { formatAmount, getQuickIncrements, isTimeUnit } from '@/lib/dailyGoalUtils';
import { getDailyGoalIconOption } from './dailyGoalIcons';

interface DailyGoalCardProps {
  goal: DailyGoalDTO;
  busy: boolean;
  onLogAction: (
    goalId: string,
    payload: { action: 'add' | 'complete' | 'undo' | 'reset'; amount?: number; note?: string; entryId?: string }
  ) => Promise<void>;
  onEdit: (goal: DailyGoalDTO) => void;
  onTogglePause: (goal: DailyGoalDTO) => Promise<void>;
  onDelete: (goalId: string) => Promise<void>;
}

export default function DailyGoalCard({
  goal,
  busy,
  onLogAction,
  onEdit,
  onTogglePause,
  onDelete,
}: DailyGoalCardProps) {
  const [customAmount, setCustomAmount] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showEntries, setShowEntries] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  const iconOpt = getDailyGoalIconOption(goal.icon);
  const GoalIcon = iconOpt.Icon;

  const { completedAmount, completed, entries } = goal.todayLog;
  const pct = goal.target > 0 ? Math.min(100, Math.round((completedAmount / goal.target) * 100)) : 0;
  const quickIncrements = getQuickIncrements(goal.target);
  const isPaused = goal.status === 'paused';
  const hasTimer = isTimeUnit(goal.unit);

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    setCustomAmount('');
    await onLogAction(goal._id, { action: 'add', amount: val });
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.24 }}
      style={{
        background: 'var(--surface)',
        border: completed
          ? '1px solid rgba(16, 185, 129, 0.45)'
          : '1px solid var(--line)',
        borderRadius: 'var(--card-radius)',
        padding: 'var(--card-pad)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'clamp(10px, 2.4vw, 14px)',
        boxShadow: completed
          ? '0 8px 28px rgba(16, 185, 129, 0.12)'
          : 'var(--card-shadow)',
        opacity: isPaused ? 0.72 : 1,
        position: 'relative',
        transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
      }}
    >
      {/* Top Row: Icon + Full-Width Title + 3-dot Menu (never squeezes title on mobile!) */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <Link
          href={`/daily-goals/${goal._id}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'clamp(8px, 2vw, 12px)',
            minWidth: 0,
            flex: 1,
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          <div
            style={{
              width: 'clamp(34px, 7vw, 42px)',
              height: 'clamp(34px, 7vw, 42px)',
              borderRadius: 10,
              background: completed ? 'rgba(16, 185, 129, 0.16)' : iconOpt.softBg,
              color: completed ? 'var(--success)' : iconOpt.accent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              border: `1px solid ${completed ? 'rgba(16, 185, 129, 0.35)' : 'transparent'}`,
            }}
          >
            {completed ? <FiCheckCircle style={{ fontSize: 'var(--text-h3)' }} /> : <GoalIcon style={{ fontSize: 'var(--text-h3)' }} />}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <h3
                style={{
                  fontSize: 'var(--text-h3)',
                  fontWeight: 800,
                  color: 'var(--ink)',
                  letterSpacing: '-0.2px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  lineHeight: 1.25,
                }}
              >
                {goal.title}
              </h3>
              {isPaused && (
                <span
                  style={{
                    fontSize: 'var(--text-xs)',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: 'rgba(245, 158, 11, 0.14)',
                    color: 'var(--warning)',
                  }}
                >
                  Paused
                </span>
              )}
            </div>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', marginTop: 2, lineHeight: 1.3 }}>
              Target: <strong style={{ color: 'var(--ink)' }}>{formatAmount(goal.target)} {goal.unit}</strong> / day
            </p>
            {goal.description && (
              <p
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--ink-subtle)',
                  marginTop: 2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {goal.description}
              </p>
            )}
          </div>
        </Link>

        {/* Overflow menu only in top-right corner so title gets maximum width */}
        <div ref={menuRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setConfirmDelete(false);
            }}
            aria-label={`Actions for ${goal.title}`}
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              border: '1px solid transparent',
              background: menuOpen ? 'var(--surface-raised)' : 'transparent',
              color: 'var(--ink-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <FiMoreVertical style={{ fontSize: 16 }} />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -4 }}
                transition={{ duration: 0.14 }}
                style={{
                  position: 'absolute',
                  top: 38,
                  right: 0,
                  zIndex: 40,
                  minWidth: 176,
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--line-strong)',
                  borderRadius: 12,
                  padding: 6,
                  boxShadow: '0 14px 34px rgba(0, 0, 0, 0.38)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(goal);
                  }}
                  style={menuItemStyle}
                >
                  <FiEdit2 style={{ fontSize: 14 }} />
                  <span>Edit Goal</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setMenuOpen(false);
                    await onTogglePause(goal);
                  }}
                  style={menuItemStyle}
                >
                  {isPaused ? <FiPlay style={{ fontSize: 'var(--text-body)' }} /> : <FiPause style={{ fontSize: 'var(--text-body)' }} />}
                  <span>{isPaused ? 'Resume Goal' : 'Pause Goal'}</span>
                </button>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await onLogAction(goal._id, { action: 'reset' });
                    }}
                    style={menuItemStyle}
                  >
                    <FiRotateCcw style={{ fontSize: 14 }} />
                    <span>Reset Today</span>
                  </button>
                )}
                <div style={{ height: 1, background: 'var(--line)', margin: '4px 6px' }} />
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    style={{ ...menuItemStyle, color: 'var(--danger)' }}
                  >
                    <FiTrash2 style={{ fontSize: 14 }} />
                    <span>Delete Goal</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      setConfirmDelete(false);
                      await onDelete(goal._id);
                    }}
                    style={{
                      ...menuItemStyle,
                      background: 'rgba(248, 113, 113, 0.16)',
                      color: 'var(--danger)',
                      fontWeight: 700,
                    }}
                  >
                    <FiTrash2 style={{ fontSize: 14 }} />
                    <span>Confirm Delete</span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Progress Section */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginBottom: 5,
            gap: 8,
          }}
        >
          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--ink)' }}>
            {formatAmount(completedAmount)}{' '}
            <span style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>
              / {formatAmount(goal.target)} {goal.unit}
            </span>
          </span>
          <span
            style={{
              fontSize: 'var(--text-xs)',
              fontWeight: 800,
              color: completed ? 'var(--success)' : 'var(--brand)',
            }}
          >
            {completed ? 'Completed!' : `${pct}%`}
          </span>
        </div>
        <div
          style={{
            width: '100%',
            height: 7,
            borderRadius: 999,
            background: 'var(--surface-raised)',
            border: '1px solid var(--line)',
            overflow: 'hidden',
          }}
        >
          <motion.div
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            style={{
              height: '100%',
              borderRadius: 999,
              background: completed
                ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
                : 'var(--brand-gradient)',
            }}
          />
        </div>
      </div>

      {/* 7-day strip + Streaks */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          paddingTop: 2,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, overflowX: 'auto', maxWidth: '100%', scrollbarWidth: 'none', paddingBottom: 2 }}>
          {goal.last7Days.map((day) => {
            const hasPartial = !day.completed && day.completedAmount > 0;
            return (
              <div
                key={day.dateKey}
                title={`${day.dateKey}: ${day.completed ? 'Completed' : hasPartial ? `${formatAmount(day.completedAmount)} ${goal.unit}` : 'Not logged'}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                <span
                  style={{
                    fontSize: 'var(--text-xs)',
                    fontWeight: day.isToday ? 800 : 600,
                    color: day.isToday ? 'var(--brand)' : 'var(--ink-subtle)',
                  }}
                >
                  {day.label}
                </span>
                <div
                  style={{
                    width: 'clamp(16px, 4.5vw, 20px)',
                    height: 'clamp(16px, 4.5vw, 20px)',
                    borderRadius: 5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: day.completed
                      ? 'var(--success)'
                      : hasPartial
                      ? 'var(--brand-soft)'
                      : 'var(--surface-raised)',
                    border: day.isToday
                      ? day.completed
                        ? '1px solid #34d399'
                        : '1.5px solid var(--brand)'
                      : hasPartial
                      ? '1px solid var(--brand-border)'
                      : '1px solid var(--line)',
                    color: '#fff',
                  }}
                >
                  {day.completed && <FiCheck style={{ fontSize: 10, strokeWidth: 3 }} />}
                  {hasPartial && (
                    <span
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        background: 'var(--brand)',
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 'var(--text-xs)',
              fontWeight: 700,
              padding: '3px 7px',
              borderRadius: 999,
              background:
                goal.currentStreak > 0 ? 'rgba(245, 158, 11, 0.14)' : 'var(--surface-raised)',
              color: goal.currentStreak > 0 ? 'var(--warning)' : 'var(--ink-subtle)',
              border: '1px solid var(--line)',
            }}
            title="Current streak"
          >
            <FiZap style={{ fontSize: 10.5 }} />
            <span>
              {goal.currentStreak}d
            </span>
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              padding: '3px 7px',
              borderRadius: 999,
              background: 'var(--surface-raised)',
              color: 'var(--ink-muted)',
              border: '1px solid var(--line)',
            }}
            title="Best streak"
          >
            <FiAward style={{ fontSize: 10.5 }} />
            <span>Best {goal.bestStreak}d</span>
          </span>

          {/* Clean compact Timer / Open pill beside streak badges */}
          <Link
            href={`/daily-goals/${goal._id}`}
            title={hasTimer ? 'Open goal timer' : 'Open goal details & 30-day history'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 999,
              border: hasTimer ? '1px solid var(--brand-border)' : '1px solid var(--line)',
              background: hasTimer ? 'var(--brand-soft)' : 'var(--surface-raised)',
              color: hasTimer ? 'var(--brand)' : 'var(--ink-muted)',
              fontSize: 'var(--text-xs)',
              fontWeight: 700,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {hasTimer ? (
              <>
                <FiPlay style={{ fontSize: 10 }} />
                <span>Timer</span>
              </>
            ) : (
              <>
                <span>Open</span>
                <FiArrowRight style={{ fontSize: 10 }} />
              </>
            )}
          </Link>
        </div>
      </div>

      {/* Action Controls */}
      {!isPaused && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            paddingTop: 8,
            borderTop: '1px solid var(--line)',
          }}
        >
          {/* Quick increment buttons */}
          {quickIncrements.map((inc) => (
            <button
              key={inc}
              type="button"
              disabled={busy}
              onClick={() => onLogAction(goal._id, { action: 'add', amount: inc })}
              style={{
                padding: '5px 9px',
                borderRadius: 8,
                border: '1px solid var(--line-strong)',
                background: 'var(--surface-raised)',
                color: 'var(--ink)',
                fontSize: 'var(--text-xs)',
                fontWeight: 700,
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.6 : 1,
                whiteSpace: 'nowrap',
              }}
            >
              +{formatAmount(inc)}
            </button>
          ))}

          {/* Custom amount form */}
          <form onSubmit={handleCustomSubmit} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <input
              type="number"
              min="0.01"
              step="any"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder="Amt"
              disabled={busy}
              aria-label={`Custom amount for ${goal.title}`}
              style={{
                width: 54,
                padding: '5px 7px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface-raised)',
                color: 'var(--ink)',
                fontSize: 'var(--text-xs)',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={busy || !customAmount || Number(customAmount) <= 0}
              style={{
                padding: '5px 8px',
                borderRadius: 8,
                border: '1px solid var(--brand-border)',
                background: 'var(--brand-soft)',
                color: 'var(--brand)',
                fontSize: 'var(--text-xs)',
                fontWeight: 700,
                cursor:
                  busy || !customAmount || Number(customAmount) <= 0
                    ? 'not-allowed'
                    : 'pointer',
                opacity: !customAmount || Number(customAmount) <= 0 ? 0.5 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              <FiPlus style={{ fontSize: 11 }} />
              <span>Log</span>
            </button>
          </form>

          {/* Spacer + Mark Complete / Undo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flex: '1 1 auto', justifyContent: 'flex-end' }}>
            {completed ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onLogAction(goal._id, { action: 'undo' })}
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  background: 'rgba(16, 185, 129, 0.14)',
                  color: 'var(--success)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  whiteSpace: 'nowrap',
                }}
                title="Undo last entry"
              >
                <FiRotateCcw style={{ fontSize: 11 }} />
                <span>Undo</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => onLogAction(goal._id, { action: 'complete' })}
                style={{
                  padding: '6px 11px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'var(--brand-gradient)',
                  color: '#fff',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  whiteSpace: 'nowrap',
                  boxShadow: '0 3px 10px var(--neon-glow)',
                  opacity: busy ? 0.7 : 1,
                }}
              >
                <FiCheck style={{ fontSize: 12 }} />
                <span>Done</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Expandable Today's Log Entries */}
      {entries.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowEntries((prev) => !prev)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--ink-subtle)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: 0,
            }}
          >
            {showEntries ? <FiChevronUp style={{ fontSize: 'var(--text-body)' }} /> : <FiChevronDown style={{ fontSize: 'var(--text-body)' }} />}
            <span>
              Today&apos;s log ({entries.length} {entries.length === 1 ? 'entry' : 'entries'})
            </span>
          </button>

          <AnimatePresence>
            {showEntries && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {entries.map((entry) => (
                    <div
                      key={entry._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '7px 10px',
                        borderRadius: 9,
                        background: 'var(--surface-raised)',
                        border: '1px solid var(--line)',
                        fontSize: 12.5,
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
                        <span style={{ color: 'var(--ink-subtle)', fontSize: 11.5 }}>
                          {new Date(entry.loggedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onLogAction(goal._id, { action: 'undo', entryId: entry._id })}
                          aria-label="Remove log entry"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--ink-subtle)',
                            cursor: busy ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: 2,
                          }}
                        >
                          <FiTrash2 style={{ fontSize: 12.5 }} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.article>
  );
}

const menuItemStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 10px',
  borderRadius: 8,
  border: 'none',
  background: 'transparent',
  color: 'var(--ink)',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  textAlign: 'left',
};
