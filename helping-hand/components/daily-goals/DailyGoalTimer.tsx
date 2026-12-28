'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiPlay,
  FiPause,
  FiRotateCcw,
  FiCheck,
  FiVolume2,
  FiVolumeX,
  FiBell,
  FiSave,
  FiClock,
} from 'react-icons/fi';
import type { DailyGoalDTO } from '@/lib/dailyGoalServer';
import {
  formatAmount,
  formatClock,
  getTargetDurationSeconds,
  unitToSeconds,
  secondsToUnitAmount,
} from '@/lib/dailyGoalUtils';
import {
  playCompletionAlarm,
  unlockAudioContext,
  requestBrowserNotificationPermission,
  sendCompletionNotification,
} from '@/lib/dailyGoalSound';

interface PersistedTimerState {
  accumulatedMs: number;
  isRunning: boolean;
  startedAtMs: number | null;
}

const DEFAULT_TIMER_STATE: PersistedTimerState = {
  accumulatedMs: 0,
  isRunning: false,
  startedAtMs: null,
};

const ALARM_PREF_KEY = 'dailyGoalAlarmEnabled';

function readTimerStorage(storageKey: string): PersistedTimerState {
  if (typeof window === 'undefined') return DEFAULT_TIMER_STATE;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_TIMER_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    const accumulatedMs =
      typeof parsed.accumulatedMs === 'number' && Number.isFinite(parsed.accumulatedMs)
        ? Math.max(0, parsed.accumulatedMs)
        : 0;
    const isRunning = Boolean(parsed.isRunning);
    const startedAtMs =
      isRunning && typeof parsed.startedAtMs === 'number' && Number.isFinite(parsed.startedAtMs)
        ? parsed.startedAtMs
        : null;
    return {
      accumulatedMs,
      isRunning: isRunning && startedAtMs !== null,
      startedAtMs,
    };
  } catch {
    return DEFAULT_TIMER_STATE;
  }
}

function writeTimerStorage(storageKey: string, state: PersistedTimerState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.accumulatedMs === 0 && !state.isRunning) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota issues
  }
}

function readAlarmPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ALARM_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

interface DailyGoalTimerProps {
  goal: DailyGoalDTO;
  dateKey: string;
  busy: boolean;
  onSaveSession: (amount: number, note: string) => Promise<void>;
  onCompleteGoal: (note: string) => Promise<void>;
}

export default function DailyGoalTimer({
  goal,
  dateKey,
  busy,
  onSaveSession,
  onCompleteGoal,
}: DailyGoalTimerProps) {
  const storageKey = `dailyGoalTimer:${goal._id}:${dateKey}`;
  const unitFactor = unitToSeconds(goal.unit) ?? 60;
  const targetSeconds = getTargetDurationSeconds(goal.target, goal.unit) ?? 60;
  const loggedTodaySeconds = Math.max(0, Math.round(goal.todayLog.completedAmount * unitFactor));

  const [timerState, setTimerState] = useState<PersistedTimerState>(() =>
    readTimerStorage(storageKey)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [alarmEnabled, setAlarmEnabled] = useState<boolean>(() => readAlarmPref());
  const [displayMode, setDisplayMode] = useState<'remaining' | 'elapsed'>(() =>
    goal.todayLog.completed ? 'elapsed' : 'remaining'
  );
  const [justCompletedAlarm, setJustCompletedAlarm] = useState(false);

  const timerStateRef = useRef<PersistedTimerState>(timerState);
  const hasAutoCompletedRef = useRef<boolean>(false);
  const alarmEnabledRef = useRef<boolean>(alarmEnabled);
  const loggedTodaySecondsRef = useRef<number>(loggedTodaySeconds);
  const targetSecondsRef = useRef<number>(targetSeconds);
  const goalCompletedRef = useRef<boolean>(goal.todayLog.completed);
  const onCompleteGoalRef = useRef(onCompleteGoal);

  useEffect(() => {
    timerStateRef.current = timerState;
  }, [timerState]);

  useEffect(() => {
    alarmEnabledRef.current = alarmEnabled;
  }, [alarmEnabled]);

  useEffect(() => {
    loggedTodaySecondsRef.current = loggedTodaySeconds;
    targetSecondsRef.current = targetSeconds;
    goalCompletedRef.current = goal.todayLog.completed;
    onCompleteGoalRef.current = onCompleteGoal;
    if (!goal.todayLog.completed) {
      hasAutoCompletedRef.current = false;
    }
  }, [loggedTodaySeconds, targetSeconds, goal.todayLog.completed, onCompleteGoal]);

  // Persist timer state externally to localStorage
  useEffect(() => {
    writeTimerStorage(storageKey, timerState);
  }, [storageKey, timerState]);

  // Persist alarm sound preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ALARM_PREF_KEY, String(alarmEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [alarmEnabled]);

  // Tick loop while timer is running + auto-complete with alarm when target reached
  useEffect(() => {
    if (!timerState.isRunning) return;

    const originalTitle = document.title;
    const interval = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      const st = timerStateRef.current;
      if (!st.isRunning || st.startedAtMs === null) return;

      const elapsedMs = st.accumulatedMs + Math.max(0, currentNow - st.startedAtMs);
      const elapsedSec = Math.floor(elapsedMs / 1000);
      const totalSec = loggedTodaySecondsRef.current + elapsedSec;
      const remainingSec = Math.max(0, targetSecondsRef.current - totalSec);

      document.title = goalCompletedRef.current
        ? `${formatClock(elapsedSec)} • ${goal.title}`
        : `${formatClock(remainingSec)} • ${goal.title}`;

      if (
        !goalCompletedRef.current &&
        !hasAutoCompletedRef.current &&
        totalSec >= targetSecondsRef.current
      ) {
        hasAutoCompletedRef.current = true;
        const cleared: PersistedTimerState = {
          accumulatedMs: 0,
          isRunning: false,
          startedAtMs: null,
        };
        setTimerState(cleared);
        writeTimerStorage(storageKey, cleared);
        setJustCompletedAlarm(true);
        document.title = `Done! • ${goal.title}`;

        if (alarmEnabledRef.current) {
          playCompletionAlarm();
        }
        sendCompletionNotification(
          `${goal.title} completed!`,
          `You finished your ${formatAmount(goal.target)} ${goal.unit} daily goal.`
        );
        onCompleteGoalRef.current('Completed with timer').catch(() => {});
      }
    }, 250);

    return () => {
      window.clearInterval(interval);
      document.title = originalTitle;
    };
  }, [timerState.isRunning, goal.title, goal.target, goal.unit, storageKey]);

  const sessionElapsedMs =
    timerState.accumulatedMs +
    (timerState.isRunning && timerState.startedAtMs !== null
      ? Math.max(0, nowMs - timerState.startedAtMs)
      : 0);
  const sessionElapsedSeconds = Math.floor(sessionElapsedMs / 1000);
  const totalSecondsToday = loggedTodaySeconds + sessionElapsedSeconds;
  const remainingSeconds = Math.max(0, targetSeconds - totalSecondsToday);
  const progressRatio = Math.min(1, targetSeconds > 0 ? totalSecondsToday / targetSeconds : 0);
  const progressPct = Math.round(progressRatio * 100);
  const unsavedAmount = secondsToUnitAmount(sessionElapsedSeconds, goal.unit);

  const isCompletedVisual = goal.todayLog.completed || justCompletedAlarm;

  const handleStartPause = () => {
    if (timerState.isRunning) {
      const currentNow = Date.now();
      const totalAccumulated =
        timerState.accumulatedMs +
        (timerState.startedAtMs !== null ? Math.max(0, currentNow - timerState.startedAtMs) : 0);
      setNowMs(currentNow);
      setTimerState({
        accumulatedMs: totalAccumulated,
        isRunning: false,
        startedAtMs: null,
      });
    } else {
      unlockAudioContext();
      requestBrowserNotificationPermission();
      const currentNow = Date.now();
      setNowMs(currentNow);
      setJustCompletedAlarm(false);
      setTimerState({
        accumulatedMs: timerState.accumulatedMs,
        isRunning: true,
        startedAtMs: currentNow,
      });
    }
  };

  const handleResetSession = () => {
    const cleared: PersistedTimerState = {
      accumulatedMs: 0,
      isRunning: false,
      startedAtMs: null,
    };
    setTimerState(cleared);
    writeTimerStorage(storageKey, cleared);
    setJustCompletedAlarm(false);
  };

  const handleSaveSession = async () => {
    if (sessionElapsedSeconds < 1) return;
    const currentNow = Date.now();
    const elapsedMs =
      timerState.accumulatedMs +
      (timerState.isRunning && timerState.startedAtMs !== null
        ? Math.max(0, currentNow - timerState.startedAtMs)
        : 0);
    const elapsedSec = Math.max(1, Math.floor(elapsedMs / 1000));
    const amountToLog = Math.max(0.01, secondsToUnitAmount(elapsedSec, goal.unit));

    const willFinish = loggedTodaySeconds + elapsedSec >= targetSeconds && !goal.todayLog.completed;

    const cleared: PersistedTimerState = {
      accumulatedMs: 0,
      isRunning: false,
      startedAtMs: null,
    };
    setTimerState(cleared);
    writeTimerStorage(storageKey, cleared);

    if (willFinish) {
      hasAutoCompletedRef.current = true;
      setJustCompletedAlarm(true);
      if (alarmEnabled) playCompletionAlarm();
      sendCompletionNotification(
        `${goal.title} completed!`,
        `You finished your ${formatAmount(goal.target)} ${goal.unit} daily goal.`
      );
      await onCompleteGoal('Completed with timer');
    } else {
      await onSaveSession(amountToLog, `Timer session (${formatClock(elapsedSec)})`);
    }
  };

  const handleTestSound = () => {
    unlockAudioContext();
    playCompletionAlarm();
  };

  // SVG Ring geometry
  const size = 248;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  const primaryClock =
    displayMode === 'remaining' && !goal.todayLog.completed
      ? formatClock(remainingSeconds)
      : formatClock(sessionElapsedSeconds > 0 ? sessionElapsedSeconds : totalSecondsToday);

  const primaryLabel =
    displayMode === 'remaining' && !goal.todayLog.completed
      ? 'Remaining today'
      : sessionElapsedSeconds > 0
      ? 'Current session'
      : 'Logged today';

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: isCompletedVisual
          ? '1px solid rgba(16, 185, 129, 0.45)'
          : timerState.isRunning
          ? '1px solid rgba(34, 211, 238, 0.5)'
          : '1px solid var(--line)',
        borderRadius: 24,
        padding: 'clamp(22px, 4vw, 34px)',
        boxShadow: isCompletedVisual
          ? '0 12px 36px rgba(16, 185, 129, 0.16)'
          : timerState.isRunning
          ? '0 12px 36px rgba(6, 182, 212, 0.18)'
          : 'var(--card-shadow)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 22,
        transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
      }}
    >
      {/* Top Bar: Mode toggle + Alarm controls */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            background: 'var(--surface-raised)',
            border: '1px solid var(--line)',
            borderRadius: 999,
            padding: 3,
            gap: 2,
          }}
        >
          {(['remaining', 'elapsed'] as const).map((mode) => {
            const active = displayMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setDisplayMode(mode)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: 'none',
                  background: active ? 'var(--brand-soft)' : 'transparent',
                  color: active ? 'var(--brand)' : 'var(--ink-muted)',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {mode === 'remaining' ? 'Countdown' : 'Stopwatch'}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={handleTestSound}
            title="Preview completion alarm chime"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 11px',
              borderRadius: 999,
              border: '1px solid var(--line)',
              background: 'var(--surface-raised)',
              color: 'var(--ink-muted)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <FiBell style={{ fontSize: 13 }} />
            <span>Test Alarm</span>
          </button>

          <button
            type="button"
            onClick={() => setAlarmEnabled((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 11px',
              borderRadius: 999,
              border: alarmEnabled ? '1px solid var(--brand-border)' : '1px solid var(--line)',
              background: alarmEnabled ? 'var(--brand-soft)' : 'var(--surface-raised)',
              color: alarmEnabled ? 'var(--brand)' : 'var(--ink-subtle)',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {alarmEnabled ? <FiVolume2 style={{ fontSize: 'var(--text-body)' }} /> : <FiVolumeX style={{ fontSize: 'var(--text-body)' }} />}
            <span>{alarmEnabled ? 'Alarm On' : 'Muted'}</span>
          </button>
        </div>
      </div>

      {/* Completion Celebration Banner */}
      <AnimatePresence>
        {justCompletedAlarm && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            style={{
              width: '100%',
              padding: '12px 16px',
              borderRadius: 14,
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              color: 'var(--success)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 13.5,
              fontWeight: 700,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <FiCheck style={{ fontSize: 17 }} />
              Target reached! Your {formatAmount(goal.target)} {goal.unit} goal is logged for today.
            </span>
            <button
              type="button"
              onClick={handleTestSound}
              style={{
                background: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                color: 'var(--success)',
                borderRadius: 999,
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Replay Chime
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Circular Progress Ring + Clock */}
      <div
        style={{
          position: 'relative',
          width: 'min(248px, 74vw)',
          aspectRatio: '1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id="dailyGoalTimerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isCompletedVisual ? '#10b981' : '#38bdf8'} />
              <stop offset="100%" stopColor={isCompletedVisual ? '#34d399' : '#14b8a6'} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-raised)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#dailyGoalTimerGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: timerState.isRunning ? 'stroke-dashoffset 0.25s linear' : 'stroke-dashoffset 0.4s ease' }}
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
            padding: 24,
          }}
        >
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: isCompletedVisual
                ? 'var(--success)'
                : timerState.isRunning
                ? 'var(--brand)'
                : 'var(--ink-subtle)',
              marginBottom: 6,
            }}
          >
            {timerState.isRunning ? 'Session Active' : primaryLabel}
          </span>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: primaryClock.length > 5 ? 'clamp(28px, 8vw, 36px)' : 'clamp(34px, 10vw, 44px)',
              fontWeight: 800,
              color: 'var(--ink)',
              letterSpacing: '-1px',
              lineHeight: 1.05,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {primaryClock}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 8, fontWeight: 600 }}>
            {progressPct}% of {formatAmount(goal.target)} {goal.unit}
          </div>
          {sessionElapsedSeconds > 0 && !goal.todayLog.completed && (
            <div style={{ fontSize: 11.5, color: 'var(--brand)', marginTop: 4, fontWeight: 700 }}>
              +{formatClock(sessionElapsedSeconds)} unsaved
            </div>
          )}
        </div>
      </div>

      {/* Live Breakdown Pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 12.5,
          color: 'var(--ink-muted)',
        }}
      >
        <span
          style={{
            padding: '5px 11px',
            borderRadius: 999,
            background: 'var(--surface-raised)',
            border: '1px solid var(--line)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <FiClock style={{ fontSize: 12.5, color: 'var(--brand)' }} />
          Logged: <strong style={{ color: 'var(--ink)' }}>{formatAmount(goal.todayLog.completedAmount)} {goal.unit}</strong>
        </span>
        {sessionElapsedSeconds > 0 && (
          <span
            style={{
              padding: '5px 11px',
              borderRadius: 999,
              background: 'var(--brand-soft)',
              border: '1px solid var(--brand-border)',
              color: 'var(--brand)',
              fontWeight: 700,
            }}
          >
            This session: +{formatAmount(Math.max(0.01, unsavedAmount))} {goal.unit}
          </span>
        )}
      </div>

      {/* Primary Timer Controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 10,
          width: '100%',
        }}
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          disabled={busy || goal.status === 'paused'}
          onClick={handleStartPause}
          style={{
            padding: 'clamp(10px, 2vw, 13px) clamp(18px, 3vw, 28px)',
            borderRadius: 14,
            border: 'none',
            background: timerState.isRunning
              ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
              : 'var(--brand-gradient)',
            color: '#fff',
            fontSize: 'var(--text-body)',
            fontWeight: 800,
            cursor: busy || goal.status === 'paused' ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: timerState.isRunning
              ? '0 8px 22px rgba(245, 158, 11, 0.28)'
              : '0 8px 22px var(--neon-glow)',
            opacity: busy || goal.status === 'paused' ? 0.6 : 1,
            minWidth: 144,
            justifyContent: 'center',
          }}
        >
          {timerState.isRunning ? (
            <>
              <FiPause style={{ fontSize: 18 }} />
              <span>Pause</span>
            </>
          ) : (
            <>
              <FiPlay style={{ fontSize: 18 }} />
              <span>{sessionElapsedSeconds > 0 ? 'Resume' : goal.todayLog.completed ? 'Continue' : 'Start Timer'}</span>
            </>
          )}
        </motion.button>

        {sessionElapsedSeconds > 0 && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveSession}
              style={{
                padding: '13px 18px',
                borderRadius: 14,
                border: '1px solid rgba(16, 185, 129, 0.45)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: 'var(--success)',
                fontSize: 'var(--text-body)',
                fontWeight: 700,
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <FiSave style={{ fontSize: 16 }} />
              <span>Save {formatAmount(Math.max(0.01, unsavedAmount))} {goal.unit}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleResetSession}
              title="Discard unsaved timer session"
              style={{
                padding: '13px 14px',
                borderRadius: 14,
                border: '1px solid var(--line)',
                background: 'var(--surface-raised)',
                color: 'var(--ink-muted)',
                fontSize: 'var(--text-body)',
                fontWeight: 600,
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <FiRotateCcw style={{ fontSize: 15 }} />
              <span>Reset</span>
            </button>
          </>
        )}
      </div>

      <p style={{ fontSize: 12, color: 'var(--ink-subtle)', textAlign: 'center', maxWidth: 420 }}>
        Your running timer stays accurate in the background and saves automatically in your browser if you switch tabs or refresh.
      </p>
    </div>
  );
}
