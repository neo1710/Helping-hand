'use client';

import React, { memo, useEffect, useRef, useState } from 'react';
import {
  FiMaximize,
  FiMinimize,
  FiRotateCw,
  FiPlus,
  FiMinus,
  FiRefreshCcw,
  FiPause,
  FiPlay,
  FiRepeat,
  FiEye,
  FiSliders,
  FiX,
  FiCamera,
  FiChevronDown,
} from 'react-icons/fi';
import { poses } from '../lib/avatarConfig';
import Avatar, { type AvatarConfig } from './Avatar';
import { startScene, type CameraFocusMode, type QualityTier, type Settings } from './AvatarScene';
import type { DebugOptions } from './AvatarValidation';
import './avatar-view.css';

export type { CameraFocusMode, QualityTier };
export const ANIMATION_PRESETS = poses;
interface Props {
  config: AvatarConfig;
  compact?: boolean;
  badgeLabel?: string;
  waveSignal?: number;
  celebrateSignal?: number;
  focusMode?: CameraFocusMode;
  focusSignal?: number;
  externalMotion?: string;
  motionSignal?: number;
  debug?: DebugOptions;
  onFinish?: () => void;
}
const views: [CameraFocusMode, string][] = [
  ['full', 'Full body'],
  ['face', 'Face'],
  ['quarter', '¾ view'],
  ['side', 'Side'],
  ['back', 'Rear'],
  ['legs', 'Shoes'],
];
function Avatar3DCanvas({
  config,
  compact,
  badgeLabel,
  waveSignal = 0,
  celebrateSignal = 0,
  focusMode = 'full',
  focusSignal = 0,
  externalMotion,
  motionSignal = 0,
  debug,
  onFinish,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stats = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof startScene> | null>(null);
  const [error, setError] = useState(false);
  const [quality, setQuality] = useState<QualityTier>('auto');
  const [theme, setTheme] = useState(0);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [loop, setLoop] = useState(false);
  const [turn, setTurn] = useState(false);
  const [full, setFull] = useState(false);
  const [menu, setMenu] = useState('');
  const [preview, setPreview] = useState({ pose: config.defaultPose || 'Idle', signal: 0 });
  const [view, setView] = useState<CameraFocusMode>(focusMode);
  const prev = useRef({ waveSignal, celebrateSignal, motionSignal, focusSignal });
  const pose = externalMotion ?? preview.pose;
  function play(next: string) {
    setPreview((old) => ({ pose: next, signal: old.signal + 1 }));
    setPlaying(true);
  }
  function choose(v: CameraFocusMode) {
    setTurn(false);
    setView(v);
    setMenu('');
    controller.current?.reset(v);
  }
  const settings: Settings = {
    config,
    pose,
    signal: preview.signal + motionSignal,
    playing,
    turn,
    loop,
    theme,
    quality,
    focus: focusMode,
    focusSignal,
    debug,
    finish: () => {
      setPreview((old) => ({ ...old, pose: 'Idle' }));
      onFinish?.();
    },
  };
  const initial = useRef(settings);
  useEffect(() => {
    const last = prev.current;
    if (waveSignal !== last.waveSignal) play('Wave');
    if (celebrateSignal !== last.celebrateSignal) play('Achievement');
    if (motionSignal !== last.motionSignal) setPlaying(true);
    if (focusSignal !== last.focusSignal) {
      setTurn(false);
      setView(focusMode);
    }
    prev.current = { waveSignal, celebrateSignal, motionSignal, focusSignal };
  }, [waveSignal, celebrateSignal, motionSignal, focusSignal, focusMode]);
  useEffect(() => {
    if (!host.current || error) return;
    try {
      controller.current = startScene(host.current, initial.current, () => setError(true), stats.current);
    } catch {
      queueMicrotask(() => setError(true));
    }
    return () => {
      controller.current?.dispose();
      controller.current = null;
    };
  }, [error]);
  useEffect(() => {
    initial.current = settings;
    controller.current?.update(settings);
  });
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenu('');
        setFull(false);
      }
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);
  if (error)
    return (
      <div className="av-fallback">
        <Avatar config={config} size={110} />
        <p>3D preview unavailable</p>
        <button onClick={() => setError(false)}>Retry WebGL</button>
      </div>
    );
  return (
    <div className="av-view" data-theme-id={theme} data-full={full} data-small={compact && !full}>
      <div
        className="av-scene"
        ref={host}
        role="region"
        tabIndex={0}
        aria-label="3D avatar. Use arrow keys to rotate, plus and minus to zoom."
        onPointerDown={() => {
          setMenu('');
          setTurn(false);
        }}
        onKeyDown={(e) => {
          const keys: Record<string, () => void> = {
            ArrowLeft: () => controller.current?.rotate(-0.22, 0),
            ArrowRight: () => controller.current?.rotate(0.22, 0),
            ArrowUp: () => controller.current?.rotate(0, 0.1),
            ArrowDown: () => controller.current?.rotate(0, -0.1),
            '+': () => controller.current?.magnify(0.85),
            '-': () => controller.current?.magnify(1.18),
            Home: () => choose('full'),
          };
          if (Object.hasOwn(keys, e.key)) {
            e.preventDefault();
            keys[e.key]();
          }
        }}
      />
      <div className="av-viewbar">
        {compact && badgeLabel && !full ? (
          <small>{badgeLabel}</small>
        ) : (
          <button
            onClick={() => setMenu(menu === 'camera' ? '' : 'camera')}
            aria-expanded={menu === 'camera'}
          >
            <FiCamera />
            {views.find(([id]) => id === view)?.[1] || 'Details'}
            <FiChevronDown />
          </button>
        )}
        <div className="av-dock">
          <button
            title={'Studio settings'}
            aria-label={'Studio settings'}
            onClick={() => setMenu(menu === 'studio' ? '' : 'studio')}
            aria-pressed={menu === 'studio'}
          >
            {<FiSliders />}
          </button>
          <button
            title={full ? 'Exit fullscreen' : 'Fullscreen preview'}
            aria-label={full ? 'Exit fullscreen' : 'Fullscreen preview'}
            onClick={() => setFull(!full)}
          >
            {full ? <FiMinimize /> : <FiMaximize />}
          </button>
        </div>
      </div>
      {menu && (
        <div className="av-menu" data-menu={menu}>
          {menu === 'camera' ? (
            views.map(([id, label]) => (
              <button key={id} aria-pressed={view === id} onClick={() => choose(id)}>
                {label}
              </button>
            ))
          ) : (
            <>
              <strong>Lighting</strong>
              {['Lagoon', 'Twilight', 'Sunrise'].map((label, i) => (
                <button key={i} aria-pressed={theme === i} onClick={() => setTheme(i)}>
                  {label}
                </button>
              ))}
              <label>
                Quality{' '}
                <select value={quality} onChange={(e) => setQuality(e.target.value as QualityTier)}>
                  {['auto', 'low', 'medium', 'high'].map((q) => (
                    <option key={q}>{q}</option>
                  ))}
                </select>
              </label>
              <button onClick={() => setLoop(!loop)} aria-pressed={loop}>
                <FiRepeat /> Loop emotes
              </button>
              {compact && (
                <button onClick={() => setMenu('camera')}>
                  <FiCamera /> Camera
                </button>
              )}
              <button onClick={() => setMenu('')}>
                <FiX /> Close
              </button>
            </>
          )}
        </div>
      )}
      <div className="av-controls">
        <div className="av-dock">
          <button
            title={playing ? 'Pause animation' : 'Play animation'}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
            onClick={() => setPlaying(!playing)}
          >
            {playing ? <FiPause /> : <FiPlay />}
          </button>
          {compact ? (
            <select aria-label="Animation" value={pose} onChange={(e) => play(e.target.value)}>
              {poses.map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
          ) : (
            <button
              title="Face close-up"
              aria-label="Face close-up"
              onClick={() => choose(view === 'face' ? 'full' : 'face')}
              aria-pressed={view === 'face'}
            >
              <FiEye />
            </button>
          )}
          <button
            title={'Auto-rotate'}
            aria-label={'Auto-rotate'}
            onClick={() => setTurn(!turn)}
            aria-pressed={turn}
          >
            {<FiRefreshCcw />}
          </button>
        </div>
        <div className="av-dock">
          <button
            title={'Zoom out'}
            aria-label={'Zoom out'}
            onClick={() => controller.current?.magnify(1.16)}
          >
            {<FiMinus />}
          </button>
          <button title={'Reset camera'} aria-label={'Reset camera'} onClick={() => choose('full')}>
            {<FiRotateCw />}
          </button>
          <button
            title={'Zoom in'}
            aria-label={'Zoom in'}
            onClick={() => controller.current?.magnify(0.86)}
          >
            {<FiPlus />}
          </button>
        </div>
      </div>
      {process.env.NODE_ENV === 'development' && <div className="av-stats" hidden={!debug} ref={stats} />}
    </div>
  );
}
export default memo(Avatar3DCanvas);
