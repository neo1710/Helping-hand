'use client';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiBarChart2, FiAward, FiTarget } from 'react-icons/fi';

interface HeroShowcaseProps {
  accentColor?: string;
}

const ROAD_D =
  'M36 146 C90 152 112 94 166 94 C214 94 224 128 266 108 C302 91 304 52 344 42';

const SEGMENTS = [
  [[36, 146], [90, 152], [112, 94], [166, 94]],
  [[166, 94], [214, 94], [224, 128], [266, 108]],
  [[266, 108], [302, 91], [304, 52], [344, 42]],
] as const;

function bezierPt(seg: readonly (readonly [number, number])[], t: number): [number, number] {
  const [p0, p1, p2, p3] = seg;
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

// Precompute uniform arc-length samples along the winding journey road
const SAMPLES = (() => {
  const pts: Array<{ x: number; y: number; len: number }> = [];
  let len = 0;
  let prev: [number, number] = [36, 146];
  pts.push({ x: prev[0], y: prev[1], len: 0 });
  for (const seg of SEGMENTS) {
    for (let i = 1; i <= 60; i++) {
      const p = bezierPt(seg, i / 60);
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      pts.push({ x: p[0], y: p[1], len });
      prev = p;
    }
  }
  return { pts, total: len };
})();

function pointAtPct(pct: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(100, pct));
  const target = (clamped / 100) * SAMPLES.total;
  const { pts } = SAMPLES;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].len < target) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const k = b.len === a.len ? 0 : (target - a.len) / (b.len - a.len);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

function closestPct(svgX: number, svgY: number): number {
  let bestDist = Infinity;
  let bestLen = 0;
  for (const p of SAMPLES.pts) {
    const d = (p.x - svgX) ** 2 + (p.y - svgY) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestLen = p.len;
    }
  }
  return Math.round((bestLen / SAMPLES.total) * 100);
}

const MILESTONES = [
  { pct: 0, short: 'Start', stage: 'Ready to Begin' },
  { pct: 25, short: 'M1', stage: 'Building Momentum' },
  { pct: 50, short: 'M2', stage: 'Halfway There' },
  { pct: 75, short: 'M3', stage: 'Final Stretch' },
  { pct: 100, short: 'Goal', stage: 'Goal Reached!' },
] as const;

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export default function HeroShowcase({ accentColor = '#06b6d4' }: HeroShowcaseProps) {
  const [isNarrow, setIsNarrow] = useState(false);
  const [isLight, setIsLight] = useState(false);
  const [progress, setProgress] = useState(65);
  const [isDraggingRoad, setIsDraggingRoad] = useState(false);
  const [isDraggingBar, setIsDraggingBar] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 559px)');
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const syncTheme = () => {
      setIsLight(document.documentElement.getAttribute('data-theme') === 'light');
    };
    syncTheme();
    window.addEventListener('theme-change', syncTheme);
    window.addEventListener('storage', syncTheme);
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      window.removeEventListener('theme-change', syncTheme);
      window.removeEventListener('storage', syncTheme);
      observer.disconnect();
    };
  }, []);

  const traveler = useMemo(() => pointAtPct(progress), [progress]);
  const milestonePts = useMemo(
    () => MILESTONES.map((m) => ({ ...m, ...pointAtPct(m.pct) })),
    []
  );

  const reachedCount = useMemo(
    () => MILESTONES.filter((m) => m.pct > 0 && progress >= m.pct).length,
    [progress]
  );

  const activeStage = useMemo(() => {
    if (progress >= 100) return 'Goal Reached!';
    if (progress >= 75) return 'Final Stretch';
    if (progress >= 50) return 'Halfway There';
    if (progress >= 25) return 'Building Momentum';
    if (progress > 0) return 'Off the Start!';
    return 'Ready to Begin';
  }, [progress]);

  const updateFromRoadPointer = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const svgX = ((clientX - rect.left) / rect.width) * 380;
    const svgY = ((clientY - rect.top) / rect.height) * 182;
    setProgress(closestPct(svgX, svgY));
    setHasInteracted(true);
  }, []);

  const updateFromBarPointer = useCallback((clientX: number) => {
    const bar = barRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    if (!rect.width) return;
    const next = Math.round(((clientX - rect.left) / rect.width) * 100);
    setProgress(Math.max(0, Math.min(100, next)));
    setHasInteracted(true);
  }, []);

  const handleRoadPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingRoad(true);
    updateFromRoadPointer(e.clientX, e.clientY);
  };

  const handleRoadPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingRoad) return;
    updateFromRoadPointer(e.clientX, e.clientY);
  };

  const handleRoadPointerUp = () => setIsDraggingRoad(false);

  const handleBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingBar(true);
    updateFromBarPointer(e.clientX);
  };

  const handleBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingBar) return;
    updateFromBarPointer(e.clientX);
  };

  const handleBarPointerUp = () => setIsDraggingBar(false);

  const handleBarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      setProgress((p) => Math.min(100, p + 5));
      setHasInteracted(true);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      setProgress((p) => Math.max(0, p - 5));
      setHasInteracted(true);
    }
  };

  const isComplete = progress >= 100;

  const badgeBaseStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: isNarrow ? 6 : 10,
    padding: isNarrow ? '8px 9px' : '10px 14px',
    borderRadius: isNarrow ? 13 : 16,
    background: 'var(--surface-glass)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    boxShadow: isLight
      ? '0 10px 26px rgba(7, 32, 44, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.8)'
      : '0 12px 28px rgba(2, 10, 14, 0.44)',
    minWidth: 0,
    pointerEvents: 'auto',
    position: isNarrow ? 'relative' : 'absolute',
    zIndex: 6,
  };

  const iconBoxStyle: React.CSSProperties = {
    width: isNarrow ? 26 : 34,
    height: isNarrow ? 26 : 34,
    borderRadius: isNarrow ? 8 : 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: isNarrow ? 13 : 16,
    flexShrink: 0,
  };

  const titleStyle: React.CSSProperties = {
    fontSize: isNarrow ? 10.5 : 12,
    fontWeight: 700,
    color: 'var(--ink)',
    whiteSpace: 'nowrap',
    lineHeight: 1.2,
  };

  const subStyle: React.CSSProperties = {
    fontSize: isNarrow ? 9.5 : 10.5,
    fontWeight: 600,
    color: 'var(--ink-muted)',
    whiteSpace: 'nowrap',
    lineHeight: 1.2,
  };

  const isInteracting = isDraggingRoad || isDraggingBar;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 580,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: isNarrow ? 14 : 0,
      }}
    >
      {/* Visual Stage */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '1.14 / 1',
          minHeight: isNarrow ? 260 : 350,
        }}
      >
        {/* Back ambient Ocean Teal glow */}
        <div
          style={{
            position: 'absolute',
            inset: '4%',
            borderRadius: '50%',
            background: isLight
              ? 'radial-gradient(circle at 55% 48%, rgba(8, 145, 178, 0.14) 0%, rgba(13, 148, 136, 0.08) 46%, transparent 74%)'
              : 'radial-gradient(circle at 55% 48%, rgba(14, 165, 233, 0.24) 0%, rgba(20, 184, 166, 0.14) 44%, transparent 74%)',
            filter: 'blur(36px)',
            pointerEvents: 'none',
          }}
        />

        {/* Orbiting Ocean Teal ring */}
        <svg
          viewBox="0 0 600 500"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            overflow: 'visible',
            zIndex: 1,
          }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="hh-orbit-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={isLight ? '#0284c7' : '#0ea5e9'} stopOpacity="0.1" />
              <stop offset="45%" stopColor={isLight ? '#0891b2' : '#22d3ee'} stopOpacity={isLight ? '0.62' : '0.9'} />
              <stop offset="100%" stopColor={isLight ? '#0d9488' : '#2dd4bf'} stopOpacity="0.2" />
            </linearGradient>
            <filter id="hh-neon" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation={isLight ? '2.5' : '4.5'} result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g transform="rotate(-11 300 258)">
            <ellipse
              cx="300"
              cy="258"
              rx="246"
              ry="74"
              fill="none"
              stroke="url(#hh-orbit-grad)"
              strokeWidth={isLight ? '1.8' : '2.4'}
              filter="url(#hh-neon)"
              opacity={isLight ? '0.52' : '0.68'}
            />
            <ellipse
              cx="300"
              cy="258"
              rx="208"
              ry="52"
              fill="none"
              stroke={isLight ? '#0d9488' : '#14b8a6'}
              strokeWidth="1.1"
              strokeDasharray="6 10"
              opacity={isLight ? '0.32' : '0.45'}
            />
          </g>
          <circle cx="96" cy="96" r="2.2" fill={isLight ? '#0284c7' : '#38bdf8'} opacity={isLight ? '0.42' : '0.7'} />
          <circle cx="485" cy="70" r="1.8" fill={isLight ? '#0d9488' : '#5eead4'} opacity={isLight ? '0.48' : '0.8'} />
          <circle cx="525" cy="215" r="2" fill={isLight ? '#0891b2' : '#22d3ee'} opacity={isLight ? '0.38' : '0.6'} />
          <circle cx="62" cy="360" r="1.8" fill={isLight ? '#0d9488' : '#2dd4bf'} opacity={isLight ? '0.38' : '0.6'} />
          <circle cx="170" cy="52" r="1.5" fill={isLight ? '#0891b2' : '#7dd3fc'} opacity={isLight ? '0.35' : '0.55'} />
        </svg>

        {/* Interactive Journey Card */}
        <motion.div
          initial={{ opacity: 0, y: 18, transformPerspective: 950, rotateY: -7, rotateX: 3 }}
          animate={{
            opacity: 1,
            y: 0,
            transformPerspective: 950,
            rotateY: isInteracting ? 0 : -5,
            rotateX: isInteracting ? 0 : 2.5,
          }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            left: isNarrow ? '2%' : '8%',
            top: isNarrow ? '6%' : '13%',
            width: isNarrow ? '96%' : '84%',
            height: isNarrow ? '86%' : '72%',
            borderRadius: 24,
            background: isLight
              ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.95) 0%, rgba(236, 247, 250, 0.90) 100%)'
              : 'linear-gradient(155deg, rgba(7, 25, 34, 0.92) 0%, rgba(4, 16, 22, 0.88) 100%)',
            border: isComplete
              ? '1.5px solid var(--teal)'
              : '1px solid var(--brand-border)',
            boxShadow: isComplete
              ? isLight
                ? '0 24px 56px rgba(13, 148, 136, 0.22), 0 0 28px rgba(13, 148, 136, 0.16)'
                : '0 24px 60px rgba(2, 12, 18, 0.6), 0 0 42px rgba(20, 184, 166, 0.34)'
              : isLight
              ? '0 22px 54px rgba(7, 32, 44, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 0 28px rgba(8, 145, 178, 0.08)'
              : '0 24px 60px rgba(2, 12, 18, 0.56), inset 0 1px 0 rgba(165, 243, 252, 0.2), 0 0 36px rgba(6, 182, 212, 0.18)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            overflow: 'hidden',
            padding: isNarrow ? '12px 13px 13px' : '16px 20px 16px',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 2,
            userSelect: 'none',
          }}
        >
          {/* Header Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginBottom: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--neon-blue)', opacity: 0.9 }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--brand)', opacity: 0.72 }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--teal)', opacity: 0.65 }} />
              <span
                style={{
                  marginLeft: 4,
                  fontSize: isNarrow ? 9.5 : 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-muted)',
                }}
              >
                Milestone Journey
              </span>
            </div>

            <motion.span
              key={activeStage}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                fontSize: isNarrow ? 9.5 : 10.5,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: isComplete ? 'rgba(20, 184, 166, 0.2)' : 'var(--brand-soft)',
                color: isComplete ? 'var(--teal)' : 'var(--brand)',
                border: `1px solid ${isComplete ? 'var(--teal)' : 'var(--brand-border)'}`,
                whiteSpace: 'nowrap',
              }}
            >
              {activeStage}
            </motion.span>
          </div>

          {/* Interactive Draggable Journey Road SVG */}
          <svg
            ref={svgRef}
            viewBox="0 0 380 182"
            onPointerDown={handleRoadPointerDown}
            onPointerMove={handleRoadPointerMove}
            onPointerUp={handleRoadPointerUp}
            onPointerCancel={handleRoadPointerUp}
            style={{
              width: '100%',
              flex: 1,
              overflow: 'visible',
              cursor: isDraggingRoad ? 'grabbing' : 'grab',
              touchAction: 'none',
            }}
            aria-label="Interactive milestone journey track — drag or slide to travel"
          >
            <defs>
              <linearGradient id="hh-journey-trail" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={isLight ? '#0284c7' : '#0ea5e9'} />
                <stop offset="55%" stopColor={isLight ? '#0891b2' : '#22d3ee'} />
                <stop offset="100%" stopColor={isLight ? '#0d9488' : '#2dd4bf'} />
              </linearGradient>
              <linearGradient id="hh-hill-far" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isLight ? '#d8eef4' : '#0a2936'} stopOpacity={isLight ? '0.9' : '0.85'} />
                <stop offset="100%" stopColor={isLight ? '#f3f9fb' : '#041016'} stopOpacity="0" />
              </linearGradient>
              <linearGradient id="hh-hill-near" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isLight ? '#c7e5ee' : '#0d3342'} stopOpacity={isLight ? '0.65' : '0.7'} />
                <stop offset="100%" stopColor={isLight ? '#f3f9fb' : '#041016'} stopOpacity="0" />
              </linearGradient>
              <filter id="hh-line-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation={isLight ? '1.8' : '3.5'} result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Subtle horizon hills */}
            <path
              d="M0 124 Q65 92 140 112 Q225 84 300 104 Q345 92 380 80 L380 182 L0 182 Z"
              fill="url(#hh-hill-far)"
            />
            <path
              d="M0 148 Q95 128 190 142 Q280 124 380 136 L380 182 L0 182 Z"
              fill="url(#hh-hill-near)"
            />

            {/* Road border, surface & dashed centerline */}
            <path
              d={ROAD_D}
              fill="none"
              stroke={isLight ? '#cde3ea' : '#061922'}
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={ROAD_D}
              fill="none"
              stroke={isLight ? '#e4f2f6' : '#0e2d3b'}
              strokeWidth="16"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={ROAD_D}
              fill="none"
              stroke={isLight ? 'rgba(8, 145, 178, 0.25)' : 'rgba(165, 243, 252, 0.16)'}
              strokeWidth="1.4"
              strokeDasharray="6 7"
              strokeLinecap="round"
            />

            {/* Live Progress Trail Glow & Core (pathLength=100 for exact sliding!) */}
            <path
              d={ROAD_D}
              pathLength={100}
              fill="none"
              stroke="url(#hh-journey-trail)"
              strokeWidth="10"
              strokeOpacity={isLight ? '0.16' : '0.24'}
              strokeLinecap="round"
              strokeDasharray="100 100"
              strokeDashoffset={100 - progress}
              filter="url(#hh-line-glow)"
              style={{
                transition: isInteracting ? 'none' : 'stroke-dashoffset 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            <path
              d={ROAD_D}
              pathLength={100}
              fill="none"
              stroke="url(#hh-journey-trail)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeDasharray="100 100"
              strokeDashoffset={100 - progress}
              filter="url(#hh-line-glow)"
              style={{
                transition: isInteracting ? 'none' : 'stroke-dashoffset 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />

            {/* Checkpoints (clickable to jump smoothly!) */}
            {milestonePts.map((cp) => {
              const isStart = cp.pct === 0;
              const isGoal = cp.pct === 100;
              const reached = progress >= cp.pct;

              return (
                <g
                  key={cp.short}
                  style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setProgress(cp.pct);
                    setHasInteracted(true);
                  }}
                >
                  {/* Generous tap hit area */}
                  <circle cx={cp.x} cy={cp.y} r="18" fill="transparent" />

                  {isGoal ? (
                    <>
                      <circle cx={cp.x} cy={cp.y} r="14" fill={isLight ? '#0d9488' : '#2dd4bf'} opacity={reached ? 0.28 : 0.14} />
                      <circle
                        cx={cp.x}
                        cy={cp.y}
                        r="7.5"
                        fill={reached ? (isLight ? '#0d9488' : '#14b8a6') : isLight ? '#ffffff' : '#071922'}
                        stroke={isLight ? '#0d9488' : '#2dd4bf'}
                        strokeWidth="2.2"
                      />
                      <line
                        x1={cp.x}
                        y1={cp.y}
                        x2={cp.x}
                        y2={cp.y - 28}
                        stroke={isLight ? '#07202c' : '#ebf7fa'}
                        strokeWidth="2.1"
                        strokeLinecap="round"
                      />
                      <motion.path
                        d={`M${cp.x} ${cp.y - 28} L${cp.x + 21} ${cp.y - 20.5} L${cp.x} ${cp.y - 13} Z`}
                        fill={isComplete ? '#fbbf24' : isLight ? '#0d9488' : '#2dd4bf'}
                        animate={isComplete ? { scale: [1, 1.16, 1] } : { scale: 1 }}
                        transition={{ duration: 0.6 }}
                        style={{ transformOrigin: `${cp.x}px ${cp.y - 20}px` }}
                      />
                      <text
                        x={cp.x}
                        y={cp.y + 23}
                        textAnchor="middle"
                        fill={isComplete ? (isLight ? '#d97706' : '#fbbf24') : isLight ? '#0d9488' : '#2dd4bf'}
                        fontSize="8.5"
                        fontWeight="800"
                        letterSpacing="0.09em"
                      >
                        GOAL
                      </text>
                    </>
                  ) : isStart ? (
                    <>
                      <circle cx={cp.x} cy={cp.y} r="10" fill={isLight ? '#0284c7' : '#0ea5e9'} opacity="0.2" />
                      <circle
                        cx={cp.x}
                        cy={cp.y}
                        r="5.5"
                        fill={isLight ? '#ffffff' : '#071922'}
                        stroke={isLight ? '#0284c7' : '#38bdf8'}
                        strokeWidth="2.4"
                      />
                      <text
                        x={cp.x}
                        y={cp.y + 23}
                        textAnchor="middle"
                        fill={isLight ? '#436778' : '#8eb3c2'}
                        fontSize="8.5"
                        fontWeight="700"
                        letterSpacing="0.08em"
                      >
                        START
                      </text>
                    </>
                  ) : (
                    <>
                      {reached && (
                        <circle cx={cp.x} cy={cp.y} r="11" fill={isLight ? '#0891b2' : '#22d3ee'} opacity="0.22" />
                      )}
                      <circle
                        cx={cp.x}
                        cy={cp.y}
                        r={reached ? 7 : 6}
                        fill={reached ? (isLight ? '#0891b2' : '#06b6d4') : isLight ? '#ffffff' : '#0b222e'}
                        stroke={reached ? (isLight ? '#ffffff' : '#ebf7fa') : isLight ? '#8db3c2' : '#2a5d70'}
                        strokeWidth="1.8"
                        style={{ transition: 'all 0.25s ease' }}
                      />
                      {reached && (
                        <path
                          d={`M${cp.x - 2.6} ${cp.y + 0.1} L${cp.x - 0.6} ${cp.y + 2.1} L${cp.x + 2.9} ${cp.y - 2}`}
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      <text
                        x={cp.x}
                        y={cp.y + 22}
                        textAnchor="middle"
                        fill={reached ? (isLight ? '#0891b2' : '#22d3ee') : isLight ? '#6b8e9e' : '#5c8394'}
                        fontSize="8"
                        fontWeight="700"
                      >
                        {cp.short}
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {/* Celebration sparkles when reaching GOAL (100%) */}
            <AnimatePresence>
              {isComplete &&
                SPARK_ANGLES.map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const gx = milestonePts[4].x;
                  const gy = milestonePts[4].y - 14;
                  return (
                    <motion.circle
                      key={deg}
                      cx={gx}
                      cy={gy}
                      r="3"
                      fill={deg % 90 === 0 ? '#fbbf24' : isLight ? '#0891b2' : '#5eead4'}
                      initial={{ cx: gx, cy: gy, opacity: 1, scale: 1 }}
                      animate={{
                        cx: gx + Math.cos(rad) * 28,
                        cy: gy + Math.sin(rad) * 24,
                        opacity: 0,
                        scale: 0.4,
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.5, ease: 'easeOut' }}
                    />
                  );
                })}
            </AnimatePresence>

            {/* Draggable Traveler Beacon */}
            <g
              style={{
                transform: `translate(${traveler.x}px, ${traveler.y}px)`,
                transition: isInteracting ? 'none' : 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                pointerEvents: 'none',
              }}
            >
              <motion.circle
                cx={0}
                cy={0}
                r={13}
                fill="none"
                stroke={isComplete ? '#fbbf24' : isLight ? '#0d9488' : '#2dd4bf'}
                strokeWidth="1.8"
                animate={{ r: [10, 21], opacity: [0.75, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
              />
              <circle
                cx={0}
                cy={0}
                r={isInteracting ? 11.5 : 9.8}
                fill={isComplete ? '#f59e0b' : isLight ? '#0d9488' : '#14b8a6'}
                stroke="#ffffff"
                strokeWidth="2.4"
                filter="url(#hh-line-glow)"
                style={{ transition: 'r 0.15s ease' }}
              />
              <circle cx={0} cy={0} r={3.2} fill="#ffffff" />

              {/* Floating live % bubble right above traveler */}
              <g transform="translate(0, -24)">
                <rect
                  x={-18}
                  y={-11}
                  width={36}
                  height={16}
                  rx={8}
                  fill={isLight ? '#07202c' : '#ebf7fa'}
                />
                <text
                  x={0}
                  y={0}
                  textAnchor="middle"
                  fill={isLight ? '#ffffff' : '#041016'}
                  fontSize="8.8"
                  fontWeight="800"
                >
                  {progress}%
                </text>
              </g>
            </g>
          </svg>

          {/* Interactive Custom Slide Track */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
                {reachedCount} of 4 Milestones unlocked
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: hasInteracted ? 'var(--brand)' : 'var(--ink-subtle)',
                  transition: 'color 0.25s ease',
                }}
              >
                {hasInteracted ? `${progress}% complete` : 'Drag the dot or slide'}
              </span>
            </div>

            <div
              ref={barRef}
              role="slider"
              tabIndex={0}
              aria-label="Slide along the journey track"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              onPointerDown={handleBarPointerDown}
              onPointerMove={handleBarPointerMove}
              onPointerUp={handleBarPointerUp}
              onPointerCancel={handleBarPointerUp}
              onKeyDown={handleBarKeyDown}
              style={{
                position: 'relative',
                height: 20,
                display: 'flex',
                alignItems: 'center',
                cursor: isDraggingBar ? 'grabbing' : 'pointer',
                touchAction: 'none',
                outline: 'none',
              }}
            >
              {/* Track background */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 7,
                  borderRadius: 999,
                  background: 'var(--line)',
                  overflow: 'visible',
                }}
              >
                {/* Filled progress */}
                <div
                  style={{
                    width: `${progress}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: isComplete
                      ? 'linear-gradient(90deg, #0ea5e9, #14b8a6, #fbbf24)'
                      : 'var(--brand-gradient)',
                    transition: isInteracting ? 'none' : 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
                {/* Draggable thumb gem */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${progress}%`,
                    top: '50%',
                    width: isDraggingBar ? 19 : 16,
                    height: isDraggingBar ? 19 : 16,
                    borderRadius: '50%',
                    transform: 'translate(-50%, -50%)',
                    background: isComplete ? '#f59e0b' : 'var(--brand)',
                    border: '2.5px solid #ffffff',
                    boxShadow: isComplete
                      ? '0 0 14px rgba(245, 158, 11, 0.7)'
                      : '0 0 14px var(--neon-glow)',
                    transition: isInteracting
                      ? 'width 0.12s ease, height 0.12s ease'
                      : 'left 0.35s cubic-bezier(0.22, 1, 0.36, 1), width 0.12s ease, height 0.12s ease',
                  }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Floating Glass Badges (around stage >= 560px, 3-col strip below < 560px) */}
      <div
        style={
          isNarrow
            ? { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, width: '100%' }
            : { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 6 }
        }
      >
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            ...badgeBaseStyle,
            border: '1px solid rgba(34, 211, 238, 0.32)',
            ...(isNarrow ? {} : { left: '-2%', bottom: '16%' }),
          }}
        >
          <div
            style={{
              ...iconBoxStyle,
              background: isLight ? 'rgba(2, 132, 199, 0.11)' : 'rgba(14, 165, 233, 0.16)',
              border: isLight ? '1px solid rgba(2, 132, 199, 0.28)' : '1px solid rgba(56, 189, 248, 0.35)',
              color: isLight ? '#0284c7' : '#38bdf8',
            }}
          >
            <FiBarChart2 />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={titleStyle}>Track</div>
            <div style={subStyle}>Progress</div>
          </div>
        </motion.div>

        <motion.div
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          style={{
            ...badgeBaseStyle,
            border: isLight ? '1px solid rgba(217, 119, 6, 0.28)' : '1px solid rgba(245, 158, 11, 0.34)',
            ...(isNarrow ? {} : { right: '0%', top: '10%' }),
          }}
        >
          <div
            style={{
              ...iconBoxStyle,
              background: isLight ? 'rgba(217, 119, 6, 0.10)' : 'rgba(245, 158, 11, 0.16)',
              border: isLight ? '1px solid rgba(217, 119, 6, 0.28)' : '1px solid rgba(251, 191, 36, 0.35)',
              color: isLight ? '#d97706' : '#fbbf24',
            }}
          >
            <FiAward />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={titleStyle}>Achieve</div>
            <div style={subStyle}>More</div>
          </div>
        </motion.div>

        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
          style={{
            ...badgeBaseStyle,
            border: isLight ? '1px solid rgba(13, 148, 136, 0.28)' : '1px solid rgba(45, 212, 191, 0.34)',
            ...(isNarrow ? {} : { right: '0%', bottom: '8%' }),
          }}
        >
          <div
            style={{
              ...iconBoxStyle,
              background: isLight ? 'rgba(13, 148, 136, 0.11)' : `${accentColor}22`,
              border: isLight ? '1px solid rgba(13, 148, 136, 0.28)' : '1px solid rgba(45, 212, 191, 0.38)',
              color: isLight ? '#0d9488' : '#2dd4bf',
            }}
          >
            <FiTarget />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={titleStyle}>Reach</div>
            <div style={subStyle}>Goals</div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
