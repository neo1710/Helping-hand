'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiCamera,
  FiCompass,
  FiMaximize,
  FiMaximize2,
  FiMinimize,
  FiPlay,
  FiSquare,
  FiRotateCw,
  FiSliders,
  FiTarget,
  FiX,
  FiZoomIn,
  FiZoomOut,
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import { MdDirectionsRun, MdSportsSoccer } from 'react-icons/md';
import type { AvatarConfig } from './Avatar';
import {
  DEFAULT_ROADMAP_CONFIG,
  isSportTheme,
  ROADMAP_ROAD_STYLES,
  ROADMAP_THEMES,
  ROADMAP_THEME_LIST,
  resolveRoadmapAccent,
  type RoadmapConfig,
  type RoadmapRoadStyle,
  type RoadmapThemeId,
} from '@/lib/roadmapThemes';
import {
  startJourneyScene,
  type JourneyCameraMode,
  type JourneyQuality,
  type JourneySceneController,
} from './JourneyScene';
import './journey-view.css';

export interface CheckpointRewardItem {
  checkpointIndex: number;
  milestoneValue?: number;
  reward: string;
}

interface GoalJourney3DCanvasProps {
  progress: number; // 0 - 100 percentage
  target: number;
  unit: string;
  checkpoints: number;
  avatarConfig: AvatarConfig;
  goalName: string;
  rewards?: CheckpointRewardItem[];
  roadmapConfig?: RoadmapConfig;
  onChangeRoadmapConfig?: (patch: Partial<RoadmapConfig>) => void;
  onSelectCheckpoint?: (info: {
    index: number;
    value: number;
    reward: string;
    reached: boolean;
  }) => void;
}

const CAMERA_MODES: { id: JourneyCameraMode; label: string }[] = [
  { id: 'follow', label: 'Follow' },
  { id: 'overview', label: 'Overview' },
  { id: 'side', label: 'Scenic' },
  { id: 'finish', label: 'Finish' },
];

export default function GoalJourney3DCanvas({
  progress,
  target,
  unit,
  checkpoints,
  avatarConfig,
  goalName,
  rewards = [],
  roadmapConfig = DEFAULT_ROADMAP_CONFIG,
  onChangeRoadmapConfig,
  onSelectCheckpoint,
}: GoalJourney3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<JourneySceneController | null>(null);

  const [webglError, setWebglError] = useState(false);
  const [cameraMode, setCameraMode] = useState<JourneyCameraMode>('follow');
  const [autoRotate, setAutoRotate] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [preview, setPreview] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<'none' | 'worlds' | 'settings'>('none');
  const [quality, setQuality] = useState<JourneyQuality>('auto');
  const [localOverride, setLocalOverride] = useState<Partial<RoadmapConfig>>({});

  const effectiveConfig: RoadmapConfig = useMemo(
    () => (onChangeRoadmapConfig ? roadmapConfig : { ...roadmapConfig, ...localOverride }),
    [roadmapConfig, localOverride, onChangeRoadmapConfig],
  );

  const activePalette = ROADMAP_THEMES[effectiveConfig.theme] || ROADMAP_THEMES.ocean;
  const activeAccent = resolveRoadmapAccent(effectiveConfig, avatarConfig.tone);
  const sport = isSportTheme(activePalette.id);
  const fraction = Math.min(1, Math.max(0, progress / 100));
  const numCheckpoints = Math.min(20, Math.max(2, checkpoints || 4));

  const rewardsRef = useRef(rewards);
  const onSelectRef = useRef(onSelectCheckpoint);
  useEffect(() => {
    rewardsRef.current = rewards;
    onSelectRef.current = onSelectCheckpoint;
  }, [rewards, onSelectCheckpoint]);

  const initialOptsRef = useRef({
    progress,
    target,
    unit,
    numCheckpoints,
    avatarConfig,
    roadmapConfig: effectiveConfig,
    quality,
    autoRotate,
  });

  // Mount WebGL scene once per target/unit/checkpoint layout
  useEffect(() => {
    const host = hostRef.current;
    if (!host || webglError) return;

    let ctrl: JourneySceneController | null = null;
    try {
      ctrl = startJourneyScene(
        host,
        {
          ...initialOptsRef.current,
          target,
          unit,
          numCheckpoints,
          getReward: (i) => rewardsRef.current[i]?.reward || `Milestone ${i + 1} Reward`,
          onSelectCheckpoint: (info) => {
            setAutoRotate(false);
            if (onSelectRef.current) setFullscreen(false);
            onSelectRef.current?.(info);
          },
          onModeChange: (m) => setCameraMode(m),
          onPreviewChange: setPreview,
        },
        () => setWebglError(true),
      );
      controllerRef.current = ctrl;
    } catch {
      queueMicrotask(() => setWebglError(true));
    }

    return () => {
      ctrl?.dispose();
      controllerRef.current = null;
      setPreview(false);
    };
  }, [target, unit, numCheckpoints, webglError]);

  // Live updates (no scene rebuild when moving progress, switching worlds, or tweaking avatar!)
  useEffect(() => {
    initialOptsRef.current = {
      progress,
      target,
      unit,
      numCheckpoints,
      avatarConfig,
      roadmapConfig: effectiveConfig,
      quality,
      autoRotate,
    };
    controllerRef.current?.updateOptions({
      progress,
      target,
      unit,
      numCheckpoints,
      avatarConfig,
      roadmapConfig: effectiveConfig,
      quality,
      autoRotate,
    });
  }, [progress, target, unit, numCheckpoints, avatarConfig, effectiveConfig, quality, autoRotate]);

  // Escape exits menus & fullscreen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen('none');
        setFullscreen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const handleCheer = useCallback(() => {
    controllerRef.current?.triggerCelebration();
    setCelebrating(true);
    window.setTimeout(() => setCelebrating(false), 2100);
  }, []);

  const switchMode = useCallback((m: JourneyCameraMode) => {
    setAutoRotate(false);
    setCameraMode(m);
    controllerRef.current?.setMode(m);
    setMenuOpen('none');
  }, []);

  const pickWorld = useCallback(
    (id: RoadmapThemeId) => {
      setMenuOpen('none');
      setAutoRotate(false);
      const patch: Partial<RoadmapConfig> = { theme: id };
      if (onChangeRoadmapConfig) {
        onChangeRoadmapConfig(patch);
      } else {
        setLocalOverride((prev) => ({ ...prev, ...patch }));
      }
    },
    [onChangeRoadmapConfig],
  );

  const pickRoadStyle = useCallback(
    (roadStyle: RoadmapRoadStyle) => {
      if (onChangeRoadmapConfig) {
        onChangeRoadmapConfig({ roadStyle });
      } else {
        setLocalOverride((prev) => ({ ...prev, roadStyle }));
      }
    },
    [onChangeRoadmapConfig],
  );

  const toggleAutoOrbit = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      if (next) controllerRef.current?.setMode('free');
      return next;
    });
  }, []);

  const checkpointList = useMemo(() => {
    const list = [];
    for (let i = 1; i <= numCheckpoints; i++) {
      const f = i / numCheckpoints;
      list.push({
        index: i,
        fraction: f,
        value: Math.round(target * (i / numCheckpoints) * 10) / 10,
        reached: fraction >= f,
        reward: rewards[i - 1]?.reward || `Milestone ${i} Reward`,
      });
    }
    return list;
  }, [numCheckpoints, target, fraction, rewards]);

  if (webglError) {
    return (
      <div className="jw-fallback">
        <strong>3D Journey Preview Unavailable</strong>
        <span>Your browser could not initialize WebGL. Try switching to 2D Map above.</span>
        <button type="button" className="jw-btn" onClick={() => setWebglError(false)}>
          Retry 3D View
        </button>
      </div>
    );
  }

  return (
    <div
      className="jw-view"
      data-full={fullscreen}
      style={{ background: activePalette.skyMid }}
    >
      <div
        ref={hostRef}
        className="jw-scene"
        role="region"
        tabIndex={0}
        aria-label={`3D journey world for ${goalName}. Drag to orbit, scroll to zoom, arrow keys to rotate.`}
        onPointerDown={() => setMenuOpen('none')}
        onKeyDown={(e) => {
          const map: Record<string, () => void> = {
            ArrowLeft: () => controllerRef.current?.orbitBy(-0.18, 0),
            ArrowRight: () => controllerRef.current?.orbitBy(0.18, 0),
            ArrowUp: () => controllerRef.current?.orbitBy(0, 0.1),
            ArrowDown: () => controllerRef.current?.orbitBy(0, -0.1),
            '+': () => controllerRef.current?.zoomBy(-1),
            '=': () => controllerRef.current?.zoomBy(-1),
            '-': () => controllerRef.current?.zoomBy(1),
            Home: () => switchMode('follow'),
          };
          if (Object.hasOwn(map, e.key)) {
            e.preventDefault();
            map[e.key]();
          }
        }}
      />

      {/* Top Glass Bar */}
      <div className="jw-topbar">
        <div className="jw-glass jw-hud">
          <div className="jw-hud-meta">
            <span
              className="jw-dot"
              style={{ background: activeAccent, boxShadow: `0 0 10px ${activeAccent}` }}
            />
            <span>{activePalette.label}</span>
          </div>
          <div className="jw-hud-value">
            {Math.round(fraction * target)}{' '}
            <span style={{ fontSize: 12, color: activeAccent }}>{unit}</span>
            <small>
              / {target} {unit}
            </small>
          </div>
        </div>

        <div className="jw-controls">
          <button
            type="button"
            className="jw-btn"
            onClick={handleCheer}
            title="Cheer & celebrate"
            aria-pressed={celebrating}
            style={{
              color: celebrating ? '#fff' : activeAccent,
              borderColor: celebrating ? activeAccent : undefined,
              background: celebrating ? `${activeAccent}44` : undefined,
            }}
          >
            <HiSparkles style={{ fontSize: 15 }} />
            <span className="jw-label-desktop">Cheer</span>
          </button>

          <button
            type="button"
            className="jw-btn"
            onClick={() => setMenuOpen(menuOpen === 'worlds' ? 'none' : 'worlds')}
            aria-pressed={menuOpen === 'worlds'}
            title="Switch 3D environment"
          >
            <FiCompass style={{ fontSize: 15 }} />
            <span className="jw-label-desktop">Worlds</span>
          </button>

          <button
            type="button"
            className="jw-btn"
            onClick={() => switchMode('follow')}
            aria-pressed={cameraMode === 'follow'}
            title="Follow companion"
          >
            <FiTarget style={{ fontSize: 15 }} />
          </button>

          <button
            type="button"
            className="jw-btn"
            onClick={() => switchMode('overview')}
            aria-pressed={cameraMode === 'overview'}
            title="Full scenic overview"
          >
            <FiMaximize2 style={{ fontSize: 14 }} />
          </button>

          <div className="jw-glass jw-dock">
            <button
              type="button"
              className="jw-btn"
              onClick={() => controllerRef.current?.zoomBy(-1)}
              title="Zoom in (+)"
              aria-label="Zoom in"
            >
              <FiZoomIn style={{ fontSize: 15 }} />
            </button>
            <button
              type="button"
              className="jw-btn"
              onClick={() => controllerRef.current?.zoomBy(1)}
              title="Zoom out (-)"
              aria-label="Zoom out"
            >
              <FiZoomOut style={{ fontSize: 15 }} />
            </button>
          </div>

          <button
            type="button"
            className="jw-btn"
            onClick={toggleAutoOrbit}
            aria-pressed={autoRotate}
            title="Cinematic auto-orbit"
          >
            <FiRotateCw style={{ fontSize: 14 }} />
          </button>

          <button
            type="button"
            className="jw-btn"
            onClick={() => setMenuOpen(menuOpen === 'settings' ? 'none' : 'settings')}
            aria-pressed={menuOpen === 'settings'}
            title="Camera & quality settings"
          >
            <FiSliders style={{ fontSize: 14 }} />
          </button>

          <button
            type="button"
            className="jw-btn"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen world'}
          >
            {fullscreen ? <FiMinimize style={{ fontSize: 15 }} /> : <FiMaximize style={{ fontSize: 15 }} />}
          </button>
        </div>
      </div>

      {/* Quick Environment Switcher Popover */}
      {menuOpen === 'worlds' && (
        <div className="jw-glass jw-menu">
          <div className="jw-menu-title">
            <span>Environments ({ROADMAP_THEME_LIST.length})</span>
            <button
              type="button"
              onClick={() => setMenuOpen('none')}
              aria-label="Close"
              style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
            >
              <FiX />
            </button>
          </div>
          <div className="jw-world-grid">
            {ROADMAP_THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                className="jw-world-item"
                aria-pressed={effectiveConfig.theme === t.id}
                onClick={() => pickWorld(t.id)}
              >
                <span className="jw-swatch" style={{ background: t.swatch }} />
                <span className="jw-world-label">
                  <strong>{t.label}</strong>
                  <span>{t.subtitle}</span>
                </span>
              </button>
            ))}
          </div>
          {!sport && (
            <>
              <div className="jw-menu-title" style={{ marginTop: 4 }}>Road Deck</div>
              <div className="jw-row-btns">
                {ROADMAP_ROAD_STYLES.map((rs) => (
                  <button
                    key={rs.id}
                    type="button"
                    className="jw-chip"
                    title={rs.desc}
                    aria-pressed={effectiveConfig.roadStyle === rs.id}
                    onClick={() => pickRoadStyle(rs.id)}
                  >
                    {rs.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Camera & Quality Settings Popover */}
      {menuOpen === 'settings' && (
        <div className="jw-glass jw-menu">
          <div className="jw-menu-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <FiCamera /> Camera View
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen('none')}
              aria-label="Close"
              style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
            >
              <FiX />
            </button>
          </div>
          <div className="jw-row-btns">
            {CAMERA_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className="jw-chip"
                aria-pressed={cameraMode === m.id}
                onClick={() => switchMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="jw-menu-title" style={{ marginTop: 4 }}>
            <span>Render Quality</span>
          </div>
          <div className="jw-row-btns">
            {(['auto', 'low', 'medium', 'high'] as JourneyQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                className="jw-chip"
                aria-pressed={quality === q}
                onClick={() => setQuality(q)}
                style={{ textTransform: 'capitalize' }}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="jw-actions">
        <div className="jw-glass jw-sports" role="group" aria-label="Sports worlds">
          {(['football', 'track'] as const).map((id) => (
            <button type="button" key={id} aria-pressed={activePalette.id === id}
              onClick={() => pickWorld(id)} title={ROADMAP_THEMES[id].subtitle}>
              {id === 'football' ? <MdSportsSoccer /> : <MdDirectionsRun />}
              {id === 'football' ? 'Football' : 'Track'}
            </button>
          ))}
        </div>
        {sport && (
          <button type="button" className="jw-btn jw-preview" aria-pressed={preview}
            title="Watch the full course without changing your progress"
            onClick={() => {
              setAutoRotate(false);
              setMenuOpen('none');
              controllerRef.current?.setPreview(!preview);
            }}>
            {preview ? <FiSquare /> : <FiPlay />}
            {preview ? 'Stop preview' : 'Preview'}
          </button>
        )}
        <div className="jw-hint">{preview ? 'Preview only · Your progress stays saved' : 'Drag to orbit · Scroll to zoom · Select a milestone'}</div>
      </div>

      {/* Bottom Milestone Scrubber */}
      <div className="jw-glass jw-bottom">
        <span className="jw-scrubber-label">Milestones:</span>
        {checkpointList.map((cp) => (
          <button
            key={cp.index}
            type="button"
            className="jw-pin-btn"
            onClick={() => controllerRef.current?.inspectCheckpoint(cp.index)}
            style={{
              background: cp.reached ? `${activeAccent}28` : 'rgba(255,255,255,0.07)',
              color: cp.reached ? '#fff' : '#cbd5e1',
              border: `1px solid ${cp.reached ? activeAccent : 'rgba(255,255,255,0.14)'}`,
            }}
          >
            {cp.reached && <span style={{ color: '#fde047' }}>★</span>}
            <span>
              {cp.value} {unit}
            </span>
          </button>
        ))}

        <button
          type="button"
          className="jw-pin-btn"
          onClick={() => switchMode('finish')}
          style={{
            background: fraction >= 1 ? 'rgba(245,158,11,0.28)' : 'rgba(255,255,255,0.07)',
            color: '#fde047',
            border: '1px solid rgba(251,191,36,0.5)',
          }}
        >
          🏆 Finish ({target} {unit})
        </button>
      </div>
    </div>
  );
}
