'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiCheck, FiAlertCircle } from 'react-icons/fi';
import { DAILY_GOAL_UNITS, formatAmount } from '@/lib/dailyGoalUtils';
import type { DailyGoalIcon } from '@/lib/models/DailyGoal';
import { DAILY_GOAL_ICON_OPTIONS } from './dailyGoalIcons';

export interface DailyGoalFormValues {
  title: string;
  description: string;
  target: number;
  unit: string;
  icon: DailyGoalIcon;
}

interface DailyGoalModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialValues?: Partial<DailyGoalFormValues>;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: DailyGoalFormValues) => Promise<void>;
}

export default function DailyGoalModal({
  isOpen,
  mode,
  initialValues,
  submitting,
  onClose,
  onSubmit,
}: DailyGoalModalProps) {
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [description, setDescription] = useState(initialValues?.description ?? '');
  const [target, setTarget] = useState(
    initialValues?.target !== undefined ? String(initialValues.target) : '50'
  );
  const [unit, setUnit] = useState(initialValues?.unit ?? 'minutes');
  const [icon, setIcon] = useState<DailyGoalIcon>(initialValues?.icon ?? 'target');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    const parsedTarget = Number(target);
    const cleanUnit = unit.trim();

    if (!cleanTitle) {
      setError('Please enter a daily goal title.');
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setError('Please enter a target greater than 0.');
      return;
    }
    if (!cleanUnit) {
      setError('Please enter or select a unit.');
      return;
    }

    try {
      await onSubmit({
        title: cleanTitle,
        description: description.trim(),
        target: parsedTarget,
        unit: cleanUnit,
        icon,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  const previewTarget = Number(target);
  const previewValid = Number.isFinite(previewTarget) && previewTarget > 0 && unit.trim().length > 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            if (!submitting) onClose();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(2, 10, 14, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 520,
              background: 'var(--surface)',
              border: '1px solid var(--line-strong)',
              borderRadius: 20,
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
              padding: 'clamp(20px, 4vw, 28px)',
              color: 'var(--ink)',
              maxHeight: 'calc(100svh - 32px)',
              overflowY: 'auto',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 20,
                gap: 12,
              }}
            >
              <div>
                <h2 style={{ fontSize: 'var(--text-h2)', fontWeight: 800, letterSpacing: '-0.4px' }}>
                  {mode === 'create' ? 'New Daily Goal' : 'Edit Daily Goal'}
                </h2>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)', marginTop: 3 }}>
                  Repeats every day. Track incrementally or mark done in one tap.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Close modal"
                style={{
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  width: 36,
                  height: 36,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--ink-muted)',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  flexShrink: 0,
                }}
              >
                <FiX style={{ fontSize: 18 }} />
              </button>
            </div>

            {error && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(248, 113, 113, 0.12)',
                  border: '1px solid rgba(248, 113, 113, 0.35)',
                  color: 'var(--danger)',
                  fontSize: 13.5,
                  fontWeight: 600,
                  marginBottom: 16,
                }}
              >
                <FiAlertCircle style={{ fontSize: 16, flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Title */}
              <div>
                <label
                  htmlFor="daily-goal-title"
                  style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}
                >
                  Goal Title
                </label>
                <input
                  id="daily-goal-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Book Reading or Push-ups"
                  maxLength={100}
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--line-strong)',
                    background: 'var(--surface-raised)',
                    color: 'var(--ink)',
                    fontSize: 'var(--text-body)',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="daily-goal-desc"
                  style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}
                >
                  Note / Description <span style={{ fontWeight: 500, color: 'var(--ink-subtle)' }}>(optional)</span>
                </label>
                <input
                  id="daily-goal-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Before bed, no phone distractions"
                  maxLength={300}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--line)',
                    background: 'var(--surface-raised)',
                    color: 'var(--ink)',
                    fontSize: 'var(--text-body)',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Target + Unit */}
              <div className="daily-modal-target-grid">
                <div>
                  <label
                    htmlFor="daily-goal-target"
                    style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}
                  >
                    Daily Target
                  </label>
                  <input
                    id="daily-goal-target"
                    type="number"
                    min="0.01"
                    step="any"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder="50"
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--line-strong)',
                      background: 'var(--surface-raised)',
                      color: 'var(--ink)',
                      fontSize: 'var(--text-body)',
                      fontWeight: 700,
                      outline: 'none',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="daily-goal-unit"
                    style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}
                  >
                    Unit
                  </label>
                  <input
                    id="daily-goal-unit"
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="minutes, reps..."
                    maxLength={24}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--line-strong)',
                      background: 'var(--surface-raised)',
                      color: 'var(--ink)',
                      fontSize: 'var(--text-body)',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Unit presets */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: -6 }}>
                {DAILY_GOAL_UNITS.map((preset) => {
                  const active = unit.trim().toLowerCase() === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setUnit(preset)}
                      style={{
                        padding: '5px 11px',
                        borderRadius: 999,
                        border: active ? '1px solid var(--brand)' : '1px solid var(--line)',
                        background: active ? 'var(--brand-soft)' : 'transparent',
                        color: active ? 'var(--brand)' : 'var(--ink-muted)',
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>

              {/* Icon Picker */}
              <div>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 8 }}>
                  Category Icon
                </span>
                <div className="daily-modal-icon-grid">
                  {DAILY_GOAL_ICON_OPTIONS.map((opt) => {
                    const selected = icon === opt.key;
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIcon(opt.key)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          padding: '9px 8px',
                          borderRadius: 11,
                          border: selected ? `1px solid ${opt.accent}` : '1px solid var(--line)',
                          background: selected ? opt.softBg : 'var(--surface-raised)',
                          color: selected ? opt.accent : 'var(--ink-muted)',
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Icon style={{ fontSize: 15, flexShrink: 0 }} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live preview */}
              {previewValid && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--brand-soft)',
                    border: '1px solid var(--brand-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13,
                  }}
                >
                  <span style={{ color: 'var(--ink-muted)' }}>Daily commitment</span>
                  <span style={{ color: 'var(--brand)', fontWeight: 800 }}>
                    {formatAmount(previewTarget)} {unit.trim()} / day
                  </span>
                </div>
              )}

              {/* Footer buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 12,
                    border: '1px solid var(--line)',
                    background: 'transparent',
                    color: 'var(--ink-muted)',
                    fontSize: 'var(--text-body)',
                    fontWeight: 600,
                    cursor: submitting ? 'not-allowed' : 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '10px 20px',
                    borderRadius: 12,
                    border: 'none',
                    background: 'var(--brand-gradient)',
                    color: '#fff',
                    fontSize: 'var(--text-body)',
                    fontWeight: 700,
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    boxShadow: '0 6px 18px var(--neon-glow)',
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  <FiCheck style={{ fontSize: 16 }} />
                  <span>
                    {submitting
                      ? 'Saving...'
                      : mode === 'create'
                      ? 'Create Daily Goal'
                      : 'Save Changes'}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
