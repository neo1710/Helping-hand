'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft,
  FiCheck,
  FiShuffle,
  FiPlusCircle,
  FiSmile,
  FiSliders,
  FiEye,
  FiTag,
  FiShield,
  FiZap,
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import { useUser } from '@auth0/nextjs-auth0/client';
import { FiLogIn } from 'react-icons/fi';
import Navbar from '@/components/Navbar';
import Avatar, { AvatarConfig } from '@/components/Avatar';
import { Canvas3DSkeleton } from '@/components/Skeleton';
import { useRealtime } from '@/components/RealtimeProvider';

// Dynamically load Three.js 3D viewport on client side only
const Avatar3DCanvas = dynamic(() => import('@/components/Avatar3DCanvas'), {
  ssr: false,
  loading: () => (
    <Canvas3DSkeleton height="100%" borderRadius={24} label="Initializing 3D Studio..." />
  ),
});

/* ─────────────────────────── CUSTOMIZATION PALETTES ─────────────────────────── */

const SKIN_TONES = [
  { label: 'Porcelain', color: '#fce4d6' },
  { label: 'Warm Peach', color: '#f0c4a0' },
  { label: 'Golden Almond', color: '#e0a982' },
  { label: 'Tan Caramel', color: '#c98e66' },
  { label: 'Rich Bronze', color: '#a0633b' },
  { label: 'Deep Cocoa', color: '#663d23' },
  { label: 'Midnight Star', color: '#475569' },
  { label: 'Frost Synth', color: '#cbd5e1' },
];

const OUTFIT_STYLES = [
  { id: 'hoodie', label: 'Cozy Hoodie', sub: 'Casual & soft' },
  { id: 'armor', label: 'Cyber Armor', sub: 'Core reactor' },
  { id: 'jacket', label: 'Varsity Jacket', sub: 'Layered street' },
  { id: 'robe', label: 'Astral Cloak', sub: 'Rune mantle' },
  { id: 'jersey', label: 'Track Runner', sub: 'Sporty stripe' },
  { id: 'tux', label: 'Crisp Suit', sub: 'Bow tie chic' },
];

const OUTFIT_COLORS = [
  { label: 'Obsidian', color: '#0f172a' },
  { label: 'Slate Navy', color: '#1e293b' },
  { label: 'Graphite', color: '#374151' },
  { label: 'Snow White', color: '#f1f5f9' },
  { label: 'Royal Indigo', color: '#312e81' },
  { label: 'Deep Teal', color: '#115e59' },
  { label: 'Crimson', color: '#881337' },
  { label: 'Forest', color: '#14532d' },
  { label: 'Espresso', color: '#451a03' },
];

const HAIR_STYLES = [
  { id: 'short', label: 'Short Crop' },
  { id: 'undercut', label: 'Undercut' },
  { id: 'spiky', label: 'Spiky Anime' },
  { id: 'mohawk', label: 'Mohawk' },
  { id: 'long', label: 'Flowing Long' },
  { id: 'bob', label: 'Sleek Bob' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'twinbuns', label: 'Space Buns' },
  { id: 'curly', label: 'Curly' },
  { id: 'afro', label: 'Cloud Afro' },
  { id: 'dreads', label: 'Styled Locs' },
  { id: 'bald', label: 'Smooth Bald' },
];

const HAIR_COLORS = [
  { label: 'Midnight Black', color: '#181412' },
  { label: 'Dark Brunette', color: '#2b2118' },
  { label: 'Chestnut Brown', color: '#573319' },
  { label: 'Auburn Rust', color: '#8d3e1f' },
  { label: 'Golden Blonde', color: '#d4a359' },
  { label: 'Silver Mist', color: '#94a3b8' },
  { label: 'Neon Cyan', color: '#06b6d4' },
  { label: 'Electric Violet', color: '#8b5cf6' },
  { label: 'Bubblegum Pink', color: '#ec4899' },
  { label: 'Ruby Crimson', color: '#e11d48' },
];

const EYE_COLORS = [
  { label: 'Deep Obsidian', color: '#1a1a2e' },
  { label: 'Emerald Jade', color: '#059669' },
  { label: 'Sky Azure', color: '#0284c7' },
  { label: 'Neon Cyan', color: '#22d3ee' },
  { label: 'Warm Hazel', color: '#d97706' },
  { label: 'Amethyst', color: '#7c3aed' },
  { label: 'Crimson', color: '#dc2626' },
  { label: 'Solar Gold', color: '#fbbf24' },
];

const AURA_TONES = [
  { label: 'Ocean Teal', color: '#06b6d4' },
  { label: 'Seafoam Mint', color: '#14b8a6' },
  { label: 'Sky Azure', color: '#0ea5e9' },
  { label: 'Emerald Jade', color: '#10b981' },
  { label: 'Sunset Coral', color: '#f43f5e' },
  { label: 'Neon Pink', color: '#ec4899' },
  { label: 'Cosmic Violet', color: '#8b5cf6' },
  { label: 'Solar Amber', color: '#f59e0b' },
  { label: 'Platinum', color: '#cbd5e1' },
];

const ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: 'Spectacles' },
  { id: 'sunglasses', label: 'Sunglasses' },
  { id: 'visor', label: 'Cyber Visor' },
  { id: 'headband', label: 'Headband' },
  { id: 'cap', label: 'Street Cap' },
  { id: 'beanie', label: 'Knit Beanie' },
  { id: 'headphones', label: 'Headphones' },
  { id: 'crown', label: 'Gold Crown' },
  { id: 'halo', label: 'Energy Halo' },
  { id: 'horns', label: 'Cyber Horns' },
  { id: 'catears', label: 'Cat Ears' },
];

const BACK_GEAR = [
  { id: 'none', label: 'None' },
  { id: 'cape', label: 'Hero Cape' },
  { id: 'wings', label: 'Holo Wings' },
  { id: 'jetpack', label: 'Jetpack' },
  { id: 'backpack', label: 'Explorer Pack' },
  { id: 'blades', label: 'Twin Blades' },
];

const AURA_EFFECTS = [
  { id: 'none', label: 'Pure Studio', desc: 'Clean showcase' },
  { id: 'ring', label: 'Gyro Rings', desc: 'Orbiting neon' },
  { id: 'orbs', label: 'Spirit Orbs', desc: 'Floating light' },
  { id: 'sparkles', label: 'Starlight', desc: 'Rising dust' },
  { id: 'flames', label: 'Solar Pulse', desc: 'Rising embers' },
];

const EXPRESSIONS = [
  { id: 'happy', label: 'Joyful' },
  { id: 'excited', label: 'Excited' },
  { id: 'confident', label: 'Confident' },
  { id: 'determined', label: 'Determined' },
  { id: 'focused', label: 'Focused' },
  { id: 'chill', label: 'Chill' },
];

// Curated starter presets showcasing outfits, gear & aura FX
const PRESETS: AvatarConfig[] = [
  {
    name: 'Cyber Blade',
    tone: '#06b6d4',
    skin: '#f0c4a0',
    hairStyle: 'spiky',
    hairColor: '#06b6d4',
    eyesColor: '#22d3ee',
    clothingStyle: 'armor',
    outfitColor: '#0f172a',
    accessory: 'visor',
    backGear: 'blades',
    auraEffect: 'ring',
    expression: 'confident',
  },
  {
    name: 'Sky Valkyrie',
    tone: '#38bdf8',
    skin: '#fce4d6',
    hairStyle: 'ponytail',
    hairColor: '#94a3b8',
    eyesColor: '#0284c7',
    clothingStyle: 'armor',
    outfitColor: '#f1f5f9',
    accessory: 'halo',
    backGear: 'wings',
    auraEffect: 'sparkles',
    expression: 'excited',
  },
  {
    name: 'Astral Sage',
    tone: '#8b5cf6',
    skin: '#e0a982',
    hairStyle: 'long',
    hairColor: '#8b5cf6',
    eyesColor: '#7c3aed',
    clothingStyle: 'robe',
    outfitColor: '#312e81',
    accessory: 'horns',
    backGear: 'cape',
    auraEffect: 'orbs',
    expression: 'focused',
  },
  {
    name: 'Solar Scout',
    tone: '#f59e0b',
    skin: '#c98e66',
    hairStyle: 'undercut',
    hairColor: '#2b2118',
    eyesColor: '#fbbf24',
    clothingStyle: 'jacket',
    outfitColor: '#1e293b',
    accessory: 'headphones',
    backGear: 'backpack',
    auraEffect: 'flames',
    expression: 'happy',
  },
  {
    name: 'Neon Sovereign',
    tone: '#ec4899',
    skin: '#a0633b',
    hairStyle: 'dreads',
    hairColor: '#181412',
    eyesColor: '#ec4899',
    clothingStyle: 'tux',
    outfitColor: '#0f172a',
    accessory: 'crown',
    backGear: 'cape',
    auraEffect: 'ring',
    expression: 'confident',
  },
  {
    name: 'Echo Runner',
    tone: '#10b981',
    skin: '#f0c4a0',
    hairStyle: 'twinbuns',
    hairColor: '#181412',
    eyesColor: '#059669',
    clothingStyle: 'jersey',
    outfitColor: '#115e59',
    accessory: 'catears',
    backGear: 'jetpack',
    auraEffect: 'sparkles',
    expression: 'chill',
  },
];

/* ─────────────────────────── SWATCH PICKER COMPONENT ─────────────────────────── */

function ColorPaletteRow({
  swatches,
  value,
  onChange,
  glowColor,
  size = 36,
}: {
  swatches: { label: string; color: string }[];
  value: string;
  onChange: (color: string) => void;
  glowColor?: string;
  size?: number;
}) {
  return (
    <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center' }}>
      {swatches.map((sw) => {
        const isSelected = value.toLowerCase() === sw.color.toLowerCase();
        return (
          <button
            key={sw.color}
            type="button"
            onClick={() => onChange(sw.color)}
            title={sw.label}
            aria-label={sw.label}
            style={{
              width: size,
              height: size,
              borderRadius: '50%',
              background: sw.color,
              border: isSelected ? `3px solid ${glowColor || 'var(--brand)'}` : '2px solid rgba(255,255,255,0.22)',
              boxShadow: isSelected ? `0 0 14px ${glowColor || sw.color}` : '0 2px 6px rgba(0,0,0,0.22)',
              cursor: 'pointer',
              transform: isSelected ? 'scale(1.14)' : 'scale(1)',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
          />
        );
      })}
      {/* Custom rainbow color picker */}
      <label
        title="Pick custom color"
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: 'conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #06b6d4, #8b5cf6, #ec4899, #f43f5e)',
          border: '2px solid rgba(255,255,255,0.35)',
          cursor: 'pointer',
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 900, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.75)' }}>+</span>
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#06b6d4'}
          onChange={(e) => onChange(e.target.value)}
          style={{ position: 'absolute', opacity: 0, inset: 0, cursor: 'pointer', width: '100%', height: '100%' }}
        />
      </label>
    </div>
  );
}

/* ─────────────────────────── MAIN STUDIO PAGE ─────────────────────────── */

type StudioTab = 'style' | 'hair' | 'face' | 'gear' | 'aura';

export default function CustomAvatarStudioPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useUser();
  const { setCurrentUserAvatar } = useRealtime();

  const [avatar, setAvatar] = useState<AvatarConfig>({
    name: 'My Custom Companion',
    tone: '#06b6d4',
    skin: '#f0c4a0',
    hairStyle: 'short',
    hairColor: '#2b2118',
    eyesColor: '#1a1a2e',
    clothingStyle: 'hoodie',
    outfitColor: '#1e293b',
    accessory: 'none',
    backGear: 'none',
    auraEffect: 'ring',
    expression: 'happy',
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('style');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Load saved avatar on mount (only when authenticated)
  useEffect(() => {
    if (!user) return;
    async function loadSavedAvatar() {
      try {
        const res = await fetch('/api/user/avatar');
        const data = await res.json();
        if (res.ok && data.customAvatar) {
          setAvatar((prev) => ({
            ...prev,
            ...data.customAvatar,
            outfitColor: data.customAvatar.outfitColor || '#1e293b',
            backGear: data.customAvatar.backGear || 'none',
            auraEffect: data.customAvatar.auraEffect || 'ring',
          }));
        }
      } catch (err) {
        console.warn('Could not load existing custom avatar:', err);
      }
    }
    loadSavedAvatar();
  }, [user]);

  const handleSaveAvatar = async (redirectTarget?: string) => {
    setSaving(true);
    setToastMsg('');
    try {
      const res = await fetch('/api/user/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(avatar),
      });
      const data = await res.json();

      if (res.ok) {
        if (data.customAvatar) {
          setCurrentUserAvatar(data.customAvatar as AvatarConfig);
        }
        setToastMsg('Custom avatar saved! Ready for your goal roadmap.');
        setTimeout(() => setToastMsg(''), 3500);
        if (redirectTarget) router.push(redirectTarget);
      } else {
        alert(data.error || 'Failed to save custom avatar');
      }
    } catch {
      alert('Network error saving custom avatar.');
    } finally {
      setSaving(false);
    }
  };

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const titles = ['Nova', 'Vortex', 'Kairo', 'Orion', 'Zephyr', 'Astra', 'Zenith', 'Sol', 'Valkyr', 'Echo', 'Lyra'];
    const roles = ['Hero', 'Runner', 'Sage', 'Scout', 'Pilot', 'Knight', 'Dreamer'];

    setAvatar({
      name: `${pick(titles)} ${pick(roles)}`,
      tone: pick(AURA_TONES).color,
      skin: pick(SKIN_TONES).color,
      hairStyle: pick(HAIR_STYLES).id,
      hairColor: pick(HAIR_COLORS).color,
      eyesColor: pick(EYE_COLORS).color,
      clothingStyle: pick(OUTFIT_STYLES).id,
      outfitColor: pick(OUTFIT_COLORS).color,
      accessory: pick(ACCESSORIES).id,
      backGear: pick(BACK_GEAR).id,
      auraEffect: pick(AURA_EFFECTS).id,
      expression: pick(EXPRESSIONS).id,
    });
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', color: 'var(--ink)' }}>
      <Navbar />

      <main
        style={{
          maxWidth: 1240,
          margin: '0 auto',
          padding: 'clamp(16px, 3.5vw, 32px) clamp(14px, 3vw, 24px) 100px',
        }}
      >
        {/* Back Link & Header */}
        <div style={{ marginBottom: 22 }}>
          <Link
            href="/goals"
            style={{
              color: 'var(--ink-muted)',
              textDecoration: 'none',
              fontSize: 14,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 8,
              fontWeight: 600,
            }}
          >
            <FiArrowLeft />
            <span>Back to Goals</span>
          </Link>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14 }}>
            <div>
              <h1
                style={{
                  fontSize: 'clamp(26px, 4.8vw, 38px)',
                  fontWeight: 900,
                  color: 'var(--ink)',
                  letterSpacing: '-1px',
                  lineHeight: 1.15,
                }}
              >
                3D Avatar <span className="gradient-text">Studio</span>
              </h1>
              <p style={{ color: 'var(--ink-muted)', marginTop: 6, fontSize: 'clamp(13.5px, 2vw, 15px)' }}>
                Forge a custom hero with outfits, back gear, expressions, and live aura effects!
              </p>
            </div>

            <button
              type="button"
              onClick={handleRandomize}
              style={{
                background: 'var(--surface)',
                color: 'var(--ink)',
                border: '1.5px solid var(--brand-border)',
                padding: '9px 18px',
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                minHeight: 40,
                boxShadow: `0 0 18px ${avatar.tone}22`,
              }}
            >
              <FiShuffle style={{ fontSize: 14, color: avatar.tone }} />
              <span>Surprise Me</span>
            </button>
          </div>
        </div>

        {/* Success Toast */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={{
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1.5px solid #10b981',
                color: '#10b981',
                padding: '12px 18px',
                borderRadius: 14,
                fontWeight: 700,
                fontSize: 14,
                marginBottom: 20,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <FiCheck style={{ fontSize: 18 }} />
              <span>{toastMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main Studio Split Grid ── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* ── Left Column: 3D Viewport + Live Preview + Presets ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ height: 'clamp(360px, 52vh, 510px)', position: 'relative' }}>
              <Avatar3DCanvas config={avatar} />
            </div>

            {/* Live 2D Roadmap Badge Preview */}
            <div
              style={{
                background: 'var(--surface)',
                border: `1px solid ${avatar.tone}44`,
                borderRadius: 20,
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                boxShadow: `0 0 24px ${avatar.tone}14`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar config={avatar} size={56} glow />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ink)' }}>
                    {avatar.name || 'Unnamed Hero'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                    2D Roadmap Pin & Leaderboard Preview
                  </div>
                </div>
              </div>

              <span
                style={{
                  background: `${avatar.tone}22`,
                  color: avatar.tone,
                  padding: '5px 12px',
                  borderRadius: 20,
                  fontSize: 11.5,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  border: `1px solid ${avatar.tone}44`,
                }}
              >
                <HiSparkles style={{ fontSize: 13 }} />
                <span>Live Sync</span>
              </span>
            </div>

            {/* Quick Inspiration Presets */}
            <div
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 20,
                padding: '16px 18px',
              }}
            >
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 800,
                  color: 'var(--ink-muted)',
                  marginBottom: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                Curated Hero Archetypes
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
                {PRESETS.map((p) => {
                  const isActive = avatar.name === p.name && avatar.clothingStyle === p.clothingStyle;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setAvatar({ ...p })}
                      style={{
                        background: isActive ? `${p.tone}1c` : 'var(--bg)',
                        border: `1.5px solid ${isActive ? p.tone : 'var(--line)'}`,
                        borderRadius: 14,
                        padding: '8px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <Avatar config={p} size={34} glow={isActive} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: 10, fontWeight: 600, color: p.tone, textTransform: 'capitalize' }}>
                          {p.clothingStyle} · {p.backGear !== 'none' ? p.backGear : p.auraEffect}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Right Column: Studio Controls Panel ── */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              borderRadius: 24,
              padding: 'clamp(18px, 3vw, 26px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Hero Name */}
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 800, color: 'var(--ink)', marginBottom: 7 }}>
                <FiTag style={{ color: avatar.tone }} />
                <span>Companion Hero Name</span>
              </label>
              <input
                type="text"
                value={avatar.name}
                maxLength={30}
                onChange={(e) => setAvatar((a) => ({ ...a, name: e.target.value }))}
                placeholder="Give your companion a name (e.g. Astra)"
                style={{
                  width: '100%',
                  padding: '11px 15px',
                  borderRadius: 12,
                  border: '1.5px solid var(--line)',
                  background: 'var(--bg)',
                  color: 'var(--ink)',
                  fontSize: 15,
                  fontWeight: 600,
                  outline: 'none',
                  minHeight: 44,
                }}
              />
            </div>

            {/* 5-Tab Studio Navigation */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, 1fr)',
                background: 'var(--bg)',
                padding: 4,
                borderRadius: 14,
                border: '1px solid var(--line)',
                gap: 4,
              }}
            >
              {(
                [
                  { id: 'style', label: 'Outfit', icon: FiShield },
                  { id: 'hair', label: 'Hair', icon: FiSliders },
                  { id: 'face', label: 'Face', icon: FiEye },
                  { id: 'gear', label: 'Gear', icon: FiSmile },
                  { id: 'aura', label: 'Aura', icon: FiZap },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: 10,
                      border: isActive ? `1px solid ${avatar.tone}55` : '1px solid transparent',
                      background: isActive ? 'var(--surface)' : 'transparent',
                      color: isActive ? avatar.tone : 'var(--ink-muted)',
                      fontWeight: isActive ? 800 : 600,
                      fontSize: 'clamp(10.5px, 2vw, 12px)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      transition: 'all 0.2s ease',
                      minHeight: 48,
                      justifyContent: 'center',
                    }}
                  >
                    <Icon style={{ fontSize: 16 }} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* ── TAB 1: OUTFIT & STYLE ── */}
            {activeTab === 'style' && (
              <div style={{ display: 'grid', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Hero Outfit
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(122px, 1fr))', gap: 8 }}>
                    {OUTFIT_STYLES.map((os) => {
                      const isSelected = (avatar.clothingStyle || 'hoodie') === os.id;
                      return (
                        <button
                          key={os.id}
                          type="button"
                          onClick={() => setAvatar((a) => ({ ...a, clothingStyle: os.id }))}
                          style={{
                            padding: '11px 10px',
                            borderRadius: 13,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ fontSize: 12.5, fontWeight: 800 }}>{os.label}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--ink-muted)', marginTop: 2 }}>{os.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Outfit Base Color
                  </div>
                  <ColorPaletteRow
                    swatches={OUTFIT_COLORS}
                    value={avatar.outfitColor || '#1e293b'}
                    onChange={(color) => setAvatar((a) => ({ ...a, outfitColor: color }))}
                    glowColor={avatar.tone}
                  />
                </div>
              </div>
            )}

            {/* ── TAB 2: HAIR ── */}
            {activeTab === 'hair' && (
              <div style={{ display: 'grid', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Hairstyle Cut ({HAIR_STYLES.length})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 8 }}>
                    {HAIR_STYLES.map((hs) => {
                      const isSelected = avatar.hairStyle === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          onClick={() => setAvatar((a) => ({ ...a, hairStyle: hs.id }))}
                          style={{
                            padding: '10px 8px',
                            borderRadius: 12,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                            fontSize: 12,
                            cursor: 'pointer',
                            textAlign: 'center',
                            minHeight: 42,
                          }}
                        >
                          {hs.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {avatar.hairStyle !== 'bald' && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                      Hair Color
                    </div>
                    <ColorPaletteRow
                      swatches={HAIR_COLORS}
                      value={avatar.hairColor}
                      onChange={(color) => setAvatar((a) => ({ ...a, hairColor: color }))}
                      glowColor={avatar.tone}
                    />
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: FACE & EXPRESSIONS ── */}
            {activeTab === 'face' && (
              <div style={{ display: 'grid', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Skin & Chassis Tone
                  </div>
                  <ColorPaletteRow
                    swatches={SKIN_TONES}
                    value={avatar.skin}
                    onChange={(color) => setAvatar((a) => ({ ...a, skin: color }))}
                    glowColor={avatar.tone}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Eye Color
                  </div>
                  <ColorPaletteRow
                    swatches={EYE_COLORS}
                    value={avatar.eyesColor || '#1a1a2e'}
                    onChange={(color) => setAvatar((a) => ({ ...a, eyesColor: color }))}
                    glowColor={avatar.tone}
                    size={34}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Facial Expression (Live 3D)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
                    {EXPRESSIONS.map((exp) => {
                      const isSelected = (avatar.expression || 'happy') === exp.id;
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => setAvatar((a) => ({ ...a, expression: exp.id }))}
                          style={{
                            padding: '10px 8px',
                            borderRadius: 12,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                            fontSize: 12,
                            cursor: 'pointer',
                            textAlign: 'center',
                            minHeight: 42,
                          }}
                        >
                          {exp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 4: GEAR (HEAD + BACK) ── */}
            {activeTab === 'gear' && (
              <div style={{ display: 'grid', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Headgear & Eyewear ({ACCESSORIES.length})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(102px, 1fr))', gap: 8 }}>
                    {ACCESSORIES.map((acc) => {
                      const isSelected = (avatar.accessory || 'none') === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setAvatar((a) => ({ ...a, accessory: acc.id }))}
                          style={{
                            padding: '10px 8px',
                            borderRadius: 12,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                            fontSize: 11.5,
                            cursor: 'pointer',
                            textAlign: 'center',
                            minHeight: 42,
                          }}
                        >
                          {acc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>
                    Back Gear <span style={{ color: 'var(--ink-subtle)', fontWeight: 600, fontSize: 11.5 }}>(drag 3D model to admire!)</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 8 }}>
                    {BACK_GEAR.map((bg) => {
                      const isSelected = (avatar.backGear || 'none') === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setAvatar((a) => ({ ...a, backGear: bg.id }))}
                          style={{
                            padding: '10px 8px',
                            borderRadius: 12,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                            fontSize: 12,
                            cursor: 'pointer',
                            textAlign: 'center',
                            minHeight: 42,
                          }}
                        >
                          {bg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 5: AURA & FX ── */}
            {activeTab === 'aura' && (
              <div style={{ display: 'grid', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 5 }}>
                    Energy Accent & Glow Color
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 12 }}>
                    Lights up your pedestal, rim lighting, trim accents, gear glow, and roadmap pin!
                  </p>
                  <ColorPaletteRow
                    swatches={AURA_TONES}
                    value={avatar.tone}
                    onChange={(color) => setAvatar((a) => ({ ...a, tone: color }))}
                    glowColor={avatar.tone}
                    size={40}
                  />
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 10 }}>
                    Animated 3D Aura Effect
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: 8 }}>
                    {AURA_EFFECTS.map((fx) => {
                      const isSelected = (avatar.auraEffect || 'ring') === fx.id;
                      return (
                        <button
                          key={fx.id}
                          type="button"
                          onClick={() => setAvatar((a) => ({ ...a, auraEffect: fx.id }))}
                          style={{
                            padding: '11px 10px',
                            borderRadius: 13,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <div style={{ fontSize: 12.5, fontWeight: 800 }}>{fx.label}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--ink-muted)', marginTop: 2 }}>{fx.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ── Save Actions ── */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                marginTop: 6,
                borderTop: '1px solid var(--line)',
                paddingTop: 18,
              }}
            >
              {!authLoading && !user ? (
                <>
                  <a
                    href="/auth/login?returnTo=%2Favatar"
                    style={{
                      width: '100%',
                      padding: '14px 22px',
                      borderRadius: 12,
                      background: 'var(--brand-gradient)',
                      color: '#fff',
                      textDecoration: 'none',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: 14.5,
                      minHeight: 48,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      boxShadow: `0 6px 22px ${avatar.tone}44`,
                    }}
                  >
                    <FiLogIn style={{ fontSize: 18 }} />
                    <span>Sign In to Save Your Avatar</span>
                  </a>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)', textAlign: 'center' }}>
                    Preview freely — sign in to save your companion & use it on goals.
                  </p>
                </>
              ) : (
                <>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => handleSaveAvatar()}
                    disabled={saving || authLoading}
                    style={{
                      width: '100%',
                      padding: '14px 22px',
                      borderRadius: 12,
                      background: 'var(--brand-gradient)',
                      color: '#fff',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: 14.5,
                      cursor: saving || authLoading ? 'not-allowed' : 'pointer',
                      opacity: saving || authLoading ? 0.7 : 1,
                      minHeight: 48,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      boxShadow: `0 6px 22px ${avatar.tone}44`,
                    }}
                  >
                    <FiCheck style={{ fontSize: 18 }} />
                    <span>{saving ? 'Saving Companion...' : 'Save as Active Companion'}</span>
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => handleSaveAvatar('/goals/new')}
                    disabled={saving || authLoading}
                    style={{
                      width: '100%',
                      padding: '12px 20px',
                      borderRadius: 12,
                      background: 'transparent',
                      color: 'var(--ink)',
                      border: '1.5px solid var(--line)',
                      fontWeight: 700,
                      fontSize: 13.5,
                      cursor: saving || authLoading ? 'not-allowed' : 'pointer',
                      minHeight: 44,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                    }}
                  >
                    <FiPlusCircle style={{ fontSize: 16, color: avatar.tone }} />
                    <span>Save & Create New Goal With This Avatar</span>
                  </motion.button>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
