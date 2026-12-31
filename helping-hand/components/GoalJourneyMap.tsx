'use client';
import { useRef, useEffect, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Avatar, { AVATAR_CONFIGS, AvatarConfig } from './Avatar';
import { motion, AnimatePresence } from 'framer-motion';
import { FiAward, FiLock, FiCheckCircle, FiBox, FiMap, FiSliders, FiRotateCcw, FiCheck } from 'react-icons/fi';
import { useUser } from '@auth0/nextjs-auth0/client';
import { Canvas3DSkeleton } from './Skeleton';
import {
  DEFAULT_ROADMAP_CONFIG,
  isSportTheme,
  ROADMAP_THEMES,
  ROADMAP_THEME_LIST,
  ROADMAP_ROAD_STYLES,
  ROADMAP_ENV_EFFECTS,
  ROADMAP_SPEEDS,
  ROADMAP_ACCENT_SWATCHES,
  ROADMAP_STORAGE_KEY,
  resolveRoadmapAccent,
  sanitizeRoadmapConfig,
  type RoadmapConfig,
} from '@/lib/roadmapThemes';

// Dynamically load Three.js 3D Goal Journey on client side
const GoalJourney3DCanvas = dynamic(() => import('./GoalJourney3DCanvas'), {
  ssr: false,
  loading: () => (
    <Canvas3DSkeleton
      height="clamp(440px, 58vh, 600px)"
      borderRadius={20}
      label="Initializing 3D Journey World..."
    />
  ),
});

export interface CheckpointRewardItem {
  checkpointIndex: number;
  milestoneValue?: number;
  reward: string;
}

interface JourneyMapProps {
  progress: number;   // 0–100 (percentage)
  target: number;
  unit: string;
  checkpoints: number;
  avatarIndex?: number;
  avatarConfig?: AvatarConfig;
  customAvatar?: Partial<AvatarConfig>;
  goalName: string;
  rewards?: CheckpointRewardItem[];
}

// ─── 2D Road definition ────────────────────────────────────────────────────────
const ROAD_D = 'M90 455 C300 470 360 330 520 330 C680 330 720 440 860 390 C1000 340 930 170 1100 140';

const SEGMENTS = [
  [[90,455],[300,470],[360,330],[520,330]],
  [[520,330],[680,330],[720,440],[860,390]],
  [[860,390],[1000,340],[930,170],[1100,140]],
] as const;

function bezierPt(seg: readonly (readonly number[])[], t: number): [number, number] {
  const [p0, p1, p2, p3] = seg;
  const u = 1 - t;
  return [
    u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0],
    u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1],
  ];
}

function buildArcTable() {
  const pts: Array<[number, number, number]> = [];
  let L = 0;
  let prev: [number, number] = [90, 455];
  pts.push([90, 455, 0]);
  for (const seg of SEGMENTS) {
    for (let i = 1; i <= 300; i++) {
      const p = bezierPt(seg, i / 300);
      L += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      pts.push([p[0], p[1], L]);
      prev = p;
    }
  }
  return { pts, total: L };
}

const ARC = buildArcTable();

function posAt(f: number): { x: number; y: number } {
  const clampedF = Math.min(1, Math.max(0, f));
  const target = clampedF * ARC.total;
  let lo = 0, hi = ARC.pts.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (ARC.pts[mid][2] < target) lo = mid; else hi = mid;
  }
  const [ax, ay, al] = ARC.pts[lo];
  const [bx, by, bl] = ARC.pts[hi];
  const k = bl === al ? 0 : (target - al) / (bl - al);
  return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k };
}

const STARS = Array.from({ length: 55 }, (_, i) => ({
  cx: 20 + (i * 137.508) % 1160,
  cy: 8  + (i * 73.137)  % 250,
  r:  i % 4 === 0 ? 1.6 : i % 3 === 0 ? 1.2 : 0.9,
  op: 0.25 + (i % 7) * 0.07,
}));

export default function GoalJourneyMap({
  progress,
  target,
  unit,
  checkpoints,
  avatarIndex = 0,
  avatarConfig,
  customAvatar,
  goalName,
  rewards = [],
}: JourneyMapProps) {
  // Use custom companion if defined (preserving ALL 3D & 2D fields!), otherwise preset config
  const av: AvatarConfig = customAvatar?.skin || customAvatar?.tone
    ? {
        ...customAvatar,
        name: customAvatar.name || 'Hero',
        tone: customAvatar.tone || '#06b6d4',
        skin: customAvatar.skin || '#f0c4a0',
        hairStyle: customAvatar.hairStyle || 'short',
        hairColor: customAvatar.hairColor || '#2b2118',
        eyesColor: customAvatar.eyesColor || '#1a1a2e',
        clothingStyle: customAvatar.clothingStyle || 'hoodie',
        outfitColor: customAvatar.outfitColor || '#1e293b',
        pantsStyle: customAvatar.pantsStyle || 'joggers',
        pantsColor: customAvatar.pantsColor || '#0f172a',
        accessory: customAvatar.accessory || 'none',
        backGear: customAvatar.backGear || 'none',
        auraEffect: customAvatar.auraEffect || 'ring',
        expression: customAvatar.expression || 'happy',
      }
    : avatarConfig || (AVATAR_CONFIGS[avatarIndex] ?? AVATAR_CONFIGS[0]);

  const { user } = useUser();
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [roadmapConfig, setRoadmapConfig] = useState<RoadmapConfig>(DEFAULT_ROADMAP_CONFIG);
  const [saveHint, setSaveHint] = useState<'idle' | 'saved'>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate saved roadmap customization (localStorage instant + MongoDB sync when signed in)
  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const cached = localStorage.getItem(ROADMAP_STORAGE_KEY);
        if (cached) setRoadmapConfig(sanitizeRoadmapConfig(JSON.parse(cached)));
      } catch {}
    });

    if (user) {
      fetch('/api/user/roadmap')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data?.roadmapTheme) return;
          const clean = sanitizeRoadmapConfig(data.roadmapTheme);
          setRoadmapConfig(clean);
          try {
            localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(clean));
          } catch {}
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, [user]);

  const updateRoadmap = (patch: Partial<RoadmapConfig>) => {
    setRoadmapConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (user) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          fetch('/api/user/roadmap', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(next),
          })
            .then((res) => {
              if (!res.ok) return;
              setSaveHint('saved');
              if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
              hintTimerRef.current = setTimeout(() => setSaveHint('idle'), 1600);
            })
            .catch(() => {});
        }, 450);
      }
      return next;
    });
  };

  const resetRoadmap = () => updateRoadmap(DEFAULT_ROADMAP_CONFIG);

  const activePalette = ROADMAP_THEMES[roadmapConfig.theme] || ROADMAP_THEMES.ocean;
  const activeAccent = resolveRoadmapAccent(roadmapConfig, av.tone);
  const sportsView = viewMode === '3d' && isSportTheme(roadmapConfig.theme);
  const shimmerSpeed = roadmapConfig.ambientSpeed === 'hyper' ? 1.15 : roadmapConfig.ambientSpeed === 'calm' ? 3.4 : 2.1;

  const pathRef = useRef<SVGPathElement>(null);
  const [pathLen, setPathLen] = useState(1500);
  const [activeModalReward, setActiveModalReward] = useState<{
    index: number;
    value: number;
    reward: string;
    reached: boolean;
  } | null>(null);

  useEffect(() => {
    if (pathRef.current) {
      const len = pathRef.current.getTotalLength();
      if (len > 0) setPathLen(len);
    }
  }, []);

  const fraction = Math.min(1, Math.max(0, progress / 100));
  const pos = useMemo(() => posAt(fraction), [fraction]);
  const trailDash = `${fraction * pathLen} ${pathLen}`;

  const numCheckpoints = Math.min(20, Math.max(2, checkpoints || 4));
  const cpFractions = useMemo(() => {
    const cps: number[] = [];
    for (let i = 1; i <= numCheckpoints; i++) {
      cps.push(i / (numCheckpoints + 0.25));
    }
    return cps;
  }, [numCheckpoints]);

  const toPercent = (x: number, y: number) => ({
    left: `${(x / 1200) * 100}%`,
    top:  `${(y / 520)  * 100}%`,
  });

  const avatarPct = toPercent(pos.x, pos.y);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* ── View Mode Switcher Header ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          padding: '2px 4px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: activeAccent,
              boxShadow: `0 0 10px ${activeAccent}`,
            }}
          />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
            {viewMode === '3d' ? '3D Journey World' : 'Classic 2D Roadmap'}
          </span>
          <span
            style={{
              fontSize: 12,
              color: 'var(--ink-muted)',
              fontWeight: 600,
            }}
          >
            • {Math.round(fraction * target)} of {target} {unit} ({Math.round(fraction * 100)}%)
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowCustomizer((v) => !v)}
            style={{
              padding: '6px 12px',
              borderRadius: 12,
              border: `1px solid ${showCustomizer ? activeAccent : 'var(--line)'}`,
              background: showCustomizer ? `${activeAccent}22` : 'var(--surface-raised)',
              color: showCustomizer ? activeAccent : 'var(--ink)',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.15s ease',
            }}
          >
            <FiSliders style={{ fontSize: 13 }} />
            <span>Customize</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              background: 'var(--surface-raised)',
              padding: 3,
              borderRadius: 12,
              border: '1px solid var(--line)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              style={{
                padding: '5px 12px',
                borderRadius: 9,
                border: 'none',
                background: viewMode === '3d' ? 'var(--brand)' : 'transparent',
                color: viewMode === '3d' ? '#fff' : 'var(--ink-muted)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.15s ease',
              }}
            >
              <FiBox style={{ fontSize: 13 }} />
              <span>3D World</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              style={{
                padding: '5px 12px',
                borderRadius: 9,
                border: 'none',
                background: viewMode === '2d' ? 'var(--brand)' : 'transparent',
                color: viewMode === '2d' ? '#fff' : 'var(--ink-muted)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.15s ease',
              }}
            >
              <FiMap style={{ fontSize: 13 }} />
              <span>2D Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Collapsible Live Roadmap Customizer Panel ── */}
      <AnimatePresence>
        {showCustomizer && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div
              style={{
                background: 'var(--surface-raised)',
                border: `1px solid ${activeAccent}44`,
                borderRadius: 16,
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                boxShadow: `0 10px 26px rgba(2, 10, 14, 0.25), 0 0 20px ${activeAccent}12`,
              }}
            >
              {/* Panel Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--ink)', letterSpacing: '0.02em' }}>
                  Roadmap Appearance
                  {saveHint === 'saved' && (
                    <span
                      style={{
                        marginLeft: 10,
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#10b981',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <FiCheck /> Saved
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetRoadmap}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--line)',
                    color: 'var(--ink-muted)',
                    borderRadius: 8,
                    padding: '4px 10px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <FiRotateCcw style={{ fontSize: 11 }} />
                  <span>Reset</span>
                </button>
              </div>

              {/* World Biome Themes */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 7 }}>
                  {viewMode === '3d' ? 'World Theme' : 'Map palette'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 152px), 1fr))', gap: 8 }}>
                  {ROADMAP_THEME_LIST.map((t) => {
                    const selected = roadmapConfig.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => updateRoadmap({ theme: t.id })}
                        style={{
                          background: selected ? `${t.accent}1e` : 'var(--surface)',
                          border: `1.5px solid ${selected ? t.accent : 'var(--line)'}`,
                          borderRadius: 11,
                          padding: '7px 9px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: 6,
                            background: t.swatch,
                            border: '1px solid rgba(255,255,255,0.28)',
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontSize: 11.5, fontWeight: selected ? 800 : 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Second Row: Highway Style + Atmosphere + Speed */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 12 }}>
                {/* Road Style */}
                {!sportsView && <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                    Highway Deck
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {ROADMAP_ROAD_STYLES.map((rs) => {
                      const active = roadmapConfig.roadStyle === rs.id;
                      return (
                        <button
                          key={rs.id}
                          type="button"
                          title={rs.desc}
                          onClick={() => updateRoadmap({ roadStyle: rs.id })}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 9,
                            border: `1.5px solid ${active ? activeAccent : 'var(--line)'}`,
                            background: active ? `${activeAccent}20` : 'var(--surface)',
                            color: active ? activeAccent : 'var(--ink)',
                            fontSize: 11.5,
                            fontWeight: active ? 800 : 600,
                            cursor: 'pointer',
                          }}
                        >
                          {rs.label}
                        </button>
                      );
                    })}
                  </div>
                </div>}

                {/* Atmosphere */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                    Sky Atmosphere
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {ROADMAP_ENV_EFFECTS.map((ef) => {
                      const active = roadmapConfig.envEffect === ef.id;
                      return (
                        <button
                          key={ef.id}
                          type="button"
                          onClick={() => updateRoadmap({ envEffect: ef.id })}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 9,
                            border: `1.5px solid ${active ? activeAccent : 'var(--line)'}`,
                            background: active ? `${activeAccent}20` : 'var(--surface)',
                            color: active ? activeAccent : 'var(--ink)',
                            fontSize: 11.5,
                            fontWeight: active ? 800 : 600,
                            cursor: 'pointer',
                          }}
                        >
                          {ef.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Motion Speed */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                    Motion Vibe
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {ROADMAP_SPEEDS.map((sp) => {
                      const active = roadmapConfig.ambientSpeed === sp.id;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => updateRoadmap({ ambientSpeed: sp.id })}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 9,
                            border: `1.5px solid ${active ? activeAccent : 'var(--line)'}`,
                            background: active ? `${activeAccent}20` : 'var(--surface)',
                            color: active ? activeAccent : 'var(--ink)',
                            fontSize: 11.5,
                            fontWeight: active ? 800 : 600,
                            cursor: 'pointer',
                          }}
                        >
                          {sp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Third Row: Accent Color + Toggleable Details */}
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Path Accent:
                  </span>
                  {(
                    [
                      { id: 'avatar', label: 'Avatar' },
                      { id: 'theme', label: 'World' },
                      { id: 'custom', label: 'Custom' },
                    ] as const
                  ).map((m) => {
                    const active = roadmapConfig.accentMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateRoadmap({ accentMode: m.id })}
                        style={{
                          padding: '4px 9px',
                          borderRadius: 8,
                          border: `1px solid ${active ? activeAccent : 'var(--line)'}`,
                          background: active ? `${activeAccent}22` : 'var(--surface)',
                          color: active ? activeAccent : 'var(--ink-muted)',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {m.label}
                      </button>
                    );
                  })}

                  {roadmapConfig.accentMode === 'custom' && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      {ROADMAP_ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateRoadmap({ accentMode: 'custom', accentColor: hex })}
                          aria-label={hex}
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            background: hex,
                            border: roadmapConfig.accentColor.toLowerCase() === hex.toLowerCase() ? '2.5px solid #fff' : '1.5px solid rgba(255,255,255,0.25)',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                      <label
                        title="Custom accent color"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: 'conic-gradient(#f43f5e, #f59e0b, #10b981, #06b6d4, #8b5cf6, #ec4899, #f43f5e)',
                          border: '1.5px solid rgba(255,255,255,0.4)',
                          position: 'relative',
                          overflow: 'hidden',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="color"
                          value={roadmapConfig.accentColor}
                          onChange={(e) => updateRoadmap({ accentMode: 'custom', accentColor: e.target.value })}
                          style={{ position: 'absolute', opacity: 0, inset: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Toggle Chips */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {(
                    [
                      { key: 'showChevrons', label: 'Chevrons' },
                      { key: 'showPylons', label: 'Lamps' },
                      { key: 'showGrid', label: 'Grid' },
                    ] as const
                  ).map(({ key, label }) => {
                    if (sportsView && key === 'showGrid') return null;
                    const on = roadmapConfig[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateRoadmap({ [key]: !on })}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: `1px solid ${on ? activeAccent : 'var(--line)'}`,
                          background: on ? `${activeAccent}22` : 'transparent',
                          color: on ? activeAccent : 'var(--ink-subtle)',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {on ? '● ' : '○ '}
                        {sportsView && key === 'showPylons' ? 'Floodlights' : label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Roadmap View (3D or 2D) ── */}
      <div style={{ position: 'relative' }}>
        {viewMode === '3d' ? (
          <GoalJourney3DCanvas
            progress={progress}
            target={target}
            unit={unit}
            checkpoints={checkpoints}
            avatarConfig={av as AvatarConfig}
            goalName={goalName}
            rewards={rewards}
            roadmapConfig={roadmapConfig}
            onChangeRoadmapConfig={updateRoadmap}
            onSelectCheckpoint={(info) => setActiveModalReward(info)}
          />
        ) : (
          <div
            style={{
              position: 'relative',
              borderRadius: 20,
              overflow: 'hidden',
              border: '1px solid var(--line)',
              background: activePalette.skyMid,
              paddingTop: 16,
            }}
          >
            <svg
              viewBox="0 0 1200 520"
              style={{ width: '100%', height: 'auto', display: 'block' }}
              preserveAspectRatio="xMidYMid meet"
              aria-label="Goal journey map"
            >
              <defs>
                <linearGradient id="jm-sky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor={activePalette.skyTop} />
                  <stop offset="55%"  stopColor={activePalette.skyMid} />
                  <stop offset="100%" stopColor={activePalette.skyBot} />
                </linearGradient>

                <linearGradient id="jm-trail" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%"   stopColor={activeAccent} stopOpacity="0.55" />
                  <stop offset="60%"  stopColor={activeAccent} stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#ffffff"      stopOpacity="0.92" />
                </linearGradient>

                <filter id="jm-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
                  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                </filter>

                <filter id="jm-flag-glow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
                  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                </filter>

                <mask id="jm-trail-mask">
                  <path
                    d={ROAD_D}
                    fill="none"
                    stroke="white"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={trailDash}
                  />
                </mask>
              </defs>

              {/* Sky */}
              <rect width="1200" height="520" fill="url(#jm-sky)" />

              {/* Stars (twinkling) */}
              {roadmapConfig.envEffect !== 'none' && !activePalette.isLight && STARS.map((s, i) => (
                <motion.circle
                  key={i}
                  cx={s.cx}
                  cy={s.cy}
                  r={s.r}
                  fill="white"
                  animate={i % 3 === 0 ? { opacity: [s.op * 0.4, Math.min(1, s.op * 1.6), s.op * 0.4] } : undefined}
                  initial={{ opacity: s.op }}
                  transition={i % 3 === 0 ? { duration: (2.4 + (i % 5) * 0.6) / (roadmapConfig.ambientSpeed === 'hyper' ? 1.7 : roadmapConfig.ambientSpeed === 'calm' ? 0.6 : 1), repeat: Infinity, ease: 'easeInOut' } : undefined}
                />
              ))}

              {/* Moon / Sun */}
              {activePalette.isLight ? (
                <circle cx="1090" cy="68" r="32" fill="#fde047" opacity="0.65" />
              ) : (
                <>
                  <circle cx="1100" cy="60" r="28" fill="#eaf6fa" opacity="0.09" />
                  <circle cx="1113" cy="54" r="22" fill={activePalette.skyTop} opacity="1" />
                </>
              )}

              {/* Far hills */}
              <path d="M0 360 Q150 290 320 330 Q480 270 660 320 Q840 270 1020 310 Q1120 290 1200 305 L1200 520 L0 520 Z"
                fill={activePalette.hillFar} opacity="0.92" />
              {/* Mid hills */}
              <path d="M0 410 Q200 370 400 395 Q580 360 780 390 Q960 360 1200 385 L1200 520 L0 520 Z"
                fill={activePalette.hillMid} opacity="0.95" />
              {/* Ground */}
              <path d="M0 468 Q300 455 600 468 Q900 458 1200 468 L1200 520 L0 520 Z"
                fill={activePalette.ground} />

              {/* Road: shadow border */}
              <path d={ROAD_D} fill="none" stroke={roadmapConfig.roadStyle === 'gold' ? '#b45309' : activePalette.roadBorder} strokeWidth="46" strokeLinecap="round" strokeLinejoin="round" />
              {/* Road: surface */}
              <path d={ROAD_D} fill="none" stroke={roadmapConfig.roadStyle === 'crystal' ? activeAccent : roadmapConfig.roadStyle === 'obsidian' ? '#0f172a' : activePalette.roadSurface} strokeOpacity={roadmapConfig.roadStyle === 'crystal' ? '0.45' : '1'} strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
              {/* Road: lane markings */}
              <path d={ROAD_D} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2"
                strokeDasharray="22 28" strokeLinecap="round" />

              {/* Trail glow (wide, soft) */}
              <path
                d={ROAD_D}
                fill="none"
                stroke="url(#jm-trail)"
                strokeWidth="22"
                strokeLinecap="round"
                strokeOpacity="0.18"
                strokeDasharray={trailDash}
                filter="url(#jm-glow)"
                style={{ transition: 'stroke-dasharray 0.9s cubic-bezier(0.4,0,0.2,1)' }}
              />
              {/* Trail core (sharp) */}
              <path
                ref={pathRef}
                d={ROAD_D}
                fill="none"
                stroke="url(#jm-trail)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={trailDash}
                filter="url(#jm-glow)"
                style={{ transition: 'stroke-dasharray 0.9s cubic-bezier(0.4,0,0.2,1)' }}
              />
              {/* Flowing energy shimmer gliding along traveled route */}
              {roadmapConfig.showChevrons && fraction > 0.02 && (
                <motion.path
                  d={ROAD_D}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeOpacity="0.65"
                  strokeDasharray="10 38"
                  mask="url(#jm-trail-mask)"
                  animate={{ strokeDashoffset: [0, -96] }}
                  transition={{ duration: shimmerSpeed, repeat: Infinity, ease: 'linear' }}
                />
              )}

              {/* Start dot */}
              <circle cx="90" cy="455" r="16" fill={activeAccent} opacity="0.18" />
              <circle cx="90" cy="455" r="9"  fill={activePalette.roadSurface} stroke={activeAccent} strokeWidth="2" />
              <circle cx="90" cy="455" r="4"  fill={activeAccent} />

              {/* Checkpoint markers */}
              {cpFractions.map((f, i) => {
                const p = posAt(f);
                const reached = fraction >= (i + 1) / numCheckpoints;
                const milestoneVal = Math.round((target * ((i + 1) / numCheckpoints)) * 10) / 10;
                const label = `${milestoneVal}${unit}`;
                const rewardText = rewards[i]?.reward || `Milestone ${i + 1} Reward`;
                const labelY = p.y - 20;

                return (
                  <g
                    key={i}
                    onClick={() =>
                      setActiveModalReward({
                        index: i + 1,
                        value: milestoneVal,
                        reward: rewardText,
                        reached,
                      })
                    }
                    style={{ cursor: 'pointer' }}
                  >
                    <circle cx={p.x} cy={p.y} r="24" fill="transparent" />

                    {reached && (
                      <circle cx={p.x} cy={p.y} r="18" fill={activeAccent} opacity="0.25" />
                    )}
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={reached ? 11 : 9}
                      fill={reached ? activeAccent : activePalette.roadSurface}
                      stroke={reached ? '#fff' : '#1d4e61'}
                      strokeWidth={reached ? '2.5' : '1.5'}
                      style={{
                        filter: reached ? `drop-shadow(0 0 10px ${activeAccent})` : 'none',
                        transition: 'all 0.5s ease',
                      }}
                    />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={reached ? 5 : 3.5}
                      fill={reached ? '#fff' : '#6b7280'}
                      style={{ transition: 'fill 0.5s ease' }}
                    />

                    {reached ? (
                      <g transform={`translate(${p.x - 6}, ${labelY - 24})`}>
                        <polygon
                          points="6,1 7.8,4.8 12,5.2 8.8,8.2 9.7,12.3 6,10.2 2.3,12.3 3.2,8.2 0,5.2 4.2,4.8"
                          fill="#ffd166"
                          filter="drop-shadow(0 0 6px #ffd166)"
                        />
                      </g>
                    ) : null}

                    {(numCheckpoints <= 10 || i % 2 === 0 || i === numCheckpoints - 1) && (
                      <>
                        <rect
                          x={p.x - 22}
                          y={labelY - 12}
                          width={44}
                          height={16}
                          rx={8}
                          fill={reached ? av.tone : '#0e2c3a'}
                          stroke={reached ? '#fff' : '#1d4e61'}
                          strokeWidth="1"
                          opacity={reached ? 0.95 : 0.85}
                        />
                        <text
                          x={p.x}
                          y={labelY - 1}
                          textAnchor="middle"
                          fill={reached ? '#fff' : '#9ca3af'}
                          fontSize="9.5"
                          fontFamily="Inter, sans-serif"
                          fontWeight="700"
                        >
                          {label}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Goal flag */}
              <g filter="url(#jm-flag-glow)">
                <motion.circle
                  cx="1100"
                  cy="140"
                  r="42"
                  fill={activeAccent}
                  animate={{ r: [32, 54, 32], opacity: [0.16, 0.04, 0.16] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                />
                <circle cx="1100" cy="140" r="28" fill={activePalette.roadSurface} stroke={activeAccent} strokeWidth="1.5" strokeOpacity="0.65" />
              </g>
              <line x1="1094" y1="154" x2="1094" y2="108" stroke={activePalette.isLight ? '#0f172a' : '#eaf6fa'} strokeWidth="2.5" strokeLinecap="round" />
              <path d="M1094 108 L1124 118 L1094 128 Z" fill={activeAccent} />
              <ellipse cx="1094" cy="155" rx="8" ry="3" fill={activePalette.skyTop} opacity="0.7" />
              <text x="1094" y="175" textAnchor="middle" fill={activeAccent} fontSize="11" fontFamily="Inter, sans-serif" fontWeight="700" letterSpacing="0.08em">GOAL</text>
              <text x="1094" y="190" textAnchor="middle" fill={activePalette.isLight ? '#0f172a' : '#eaf6fa'} fontSize="12" fontFamily="Inter, sans-serif" fontWeight="600">{target}{unit}</text>

              <text x="90" y="478" textAnchor="middle" fill={activePalette.labelMuted} fontSize="11"
                fontFamily="Inter, sans-serif" fontWeight="600" letterSpacing="0.06em">START</text>
            </svg>

            {/* Responsive Avatar Overlay on 2D */}
            <div
              aria-label="Avatar position"
              style={{
                position: 'absolute',
                left: avatarPct.left,
                top: avatarPct.top,
                transform: 'translate(-50%, calc(-100% - 4px))',
                transition: 'left 0.9s cubic-bezier(0.4,0,0.2,1), top 0.9s cubic-bezier(0.4,0,0.2,1)',
                zIndex: 10,
                pointerEvents: 'none',
              }}
            >
              <div className="gt-bob" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <div
                  style={{
                    padding: '2px 8px',
                    borderRadius: 100,
                    background: '#e9ecf1',
                    color: '#12161c',
                    fontSize: 'clamp(9px, 2vw, 11px)',
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
                    letterSpacing: '0.02em',
                  }}
                >
                  {Math.round(fraction * target)}{unit}
                </div>

                <div
                  style={{
                    position: 'relative',
                    width: 'clamp(38px, 5.5vw, 50px)',
                    height: 'clamp(38px, 5.5vw, 50px)',
                  }}
                >
                  <div
                    className="gt-pulse"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '50%',
                      background: av.tone,
                      opacity: 0.35,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '50%',
                      background: av.tone,
                      padding: 2.5,
                      boxSizing: 'border-box',
                      boxShadow: `0 0 16px ${av.tone}66, 0 6px 20px rgba(0,0,0,0.5)`,
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        overflow: 'hidden',
                        background: '#071922',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Avatar config={av} size={48} />
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    width: 0,
                    height: 0,
                    borderLeft: '5px solid transparent',
                    borderRight: '5px solid transparent',
                    borderTop: `7px solid ${av.tone}`,
                    marginTop: -4,
                    filter: `drop-shadow(0 2px 4px ${av.tone}44)`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── Interactive Milestone Reward Modal (Works for both 3D & 2D) ── */}
        <AnimatePresence>
          {activeModalReward && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.72)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 40,
                padding: 16,
              }}
              onClick={() => setActiveModalReward(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: 'var(--surface-glass)',
                  backdropFilter: 'blur(16px)',
                  border: `2px solid ${activeModalReward.reached ? '#10b981' : 'var(--line)'}`,
                  borderRadius: 20,
                  padding: '24px 20px',
                  maxWidth: 380,
                  width: '100%',
                  boxShadow: '0 20px 44px rgba(2, 10, 14, 0.55)',
                  textAlign: 'center',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                  {activeModalReward.reached ? (
                    <FiAward style={{ fontSize: 44, color: '#3fcf8e' }} />
                  ) : (
                    <FiLock style={{ fontSize: 44, color: '#f59e0b' }} />
                  )}
                </div>
                <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 800, color: 'var(--ink)', marginBottom: 4 }}>
                  Checkpoint {activeModalReward.index} ({activeModalReward.value} {unit})
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: activeModalReward.reached ? '#3fcf8e' : '#f59e0b',
                    marginBottom: 16,
                  }}
                >
                  {activeModalReward.reached ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <FiCheckCircle style={{ fontSize: 14 }} />
                      <span>Reached & Unlocked!</span>
                    </span>
                  ) : (
                    `Locked — reach ${activeModalReward.value} ${unit} to unlock`
                  )}
                </p>

                <div
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    borderRadius: 14,
                    padding: '14px 16px',
                    border: '1px solid rgba(255,255,255,0.1)',
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 4 }}>
                    Designated Reward:
                  </div>
                  <div style={{ fontSize: 'var(--text-h3)', fontWeight: 700, color: 'var(--ink)', wordBreak: 'break-word' }}>
                    {activeModalReward.reward}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveModalReward(null)}
                  style={{
                    background: 'var(--brand)',
                    color: '#fff',
                    border: 'none',
                    padding: '10px 24px',
                    borderRadius: 10,
                    fontWeight: 700,
                    fontSize: 'var(--text-body)',
                    cursor: 'pointer',
                    minHeight: 44,
                  }}
                >
                  Got it
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Responsive Legend Strip (Beneath Map) ── */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '8px 16px',
          padding: '8px 12px',
          background: 'var(--surface-raised)',
          borderRadius: 12,
          border: '1px solid var(--line)',
        }}
      >
        {[
          { color: activeAccent, label: 'Traveled Route' },
          { color: sportsView ? '#fff7db' : '#334763', label: 'Path Ahead' },
          { color: sportsView ? activeAccent : '#ffd166', label: 'Unlocked Milestones' },
          { color: '#f59e0b', label: 'Upcoming Rewards (Tap pins)' },
        ].map(({ color, label }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 12, height: 4, borderRadius: 2, background: color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: 'var(--ink-muted)', whiteSpace: 'nowrap', fontWeight: 600 }}>
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
