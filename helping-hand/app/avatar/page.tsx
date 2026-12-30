'use client';

import { useState, useEffect, useRef } from 'react';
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

const TOP_STYLES = [
  { id: 'hoodie', label: 'Cozy Hoodie', sub: 'Casual & soft' },
  { id: 'windbreaker', label: 'Windbreaker', sub: 'Chevron zip' },
  { id: 'denim', label: 'Denim Jacket', sub: 'Contrast stitching' },
  { id: 'sailor', label: 'Sailor Top', sub: 'Ribbon collar' },
  { id: 'armor', label: 'Cyber Armor', sub: 'Core reactor' },
  { id: 'jacket', label: 'Varsity Jacket', sub: 'Layered street' },
  { id: 'trench', label: 'Trench Coat', sub: 'Noir belted' },
  { id: 'bomber', label: 'Bomber Jacket', sub: 'Quilted zip' },
  { id: 'tshirt', label: 'Classic Tee', sub: 'Short sleeve' },
  { id: 'vest', label: 'Tech Vest', sub: 'Utility gear' },
  { id: 'sweater', label: 'Knit Sweater', sub: 'Turtleneck' },
  { id: 'kimono', label: 'Cyber Kimono', sub: 'Obi wrap' },
  { id: 'robe', label: 'Astral Cloak', sub: 'Rune mantle' },
  { id: 'jersey', label: 'Track Runner', sub: 'Sporty stripe' },
  { id: 'tux', label: 'Crisp Suit', sub: 'Bow tie chic' },
];

const SHOES = [
  { id: 'auto', label: 'Match outfit' },
  { id: 'high', label: 'High tops' },
  { id: 'runner', label: 'Runners' },
  { id: 'boots', label: 'Trail boots' },
] as const;

const LOOKS = [
  { label: 'Classic', bodyStyle: 'classic', headShape: 'round', chinStyle: 'soft', hairStyle: 'short',
    noseStyle: 'button', eyebrowStyle: 'arched', eyeStyle: 'round', faceDetail: 'none',
    clothingStyle: 'hoodie', pantsStyle: 'joggers' },
  { label: 'Male', bodyStyle: 'male', headShape: 'chiseled', chinStyle: 'strong', hairStyle: 'undercut',
    noseStyle: 'sculpted', eyebrowStyle: 'bold', eyeStyle: 'almond', faceDetail: 'stubble',
    clothingStyle: 'denim', pantsStyle: 'cargo' },
  { label: 'Female', bodyStyle: 'female', headShape: 'heart', chinStyle: 'soft', hairStyle: 'waves',
    noseStyle: 'cute', eyebrowStyle: 'soft', eyeStyle: 'lash', faceDetail: 'freckles',
    clothingStyle: 'sailor', pantsStyle: 'flares' },
] as const;

const BODY_STYLES = [
  { id: 'classic', label: 'Classic' }, { id: 'male', label: 'Broad' }, { id: 'female', label: 'Tapered' },
] as const;
const EYE_STYLES = [
  { id: 'round', label: 'Round' }, { id: 'almond', label: 'Almond' }, { id: 'lash', label: 'Winged lashes' },
] as const;
const FACE_DETAILS = [
  { id: 'none', label: 'Natural' }, { id: 'freckles', label: 'Freckles' },
  { id: 'stubble', label: 'Stubble' }, { id: 'beard', label: 'Beard' }, { id: 'moustache', label: 'Moustache' },
] as const;

const PANTS_STYLES = [
  { id: 'joggers', label: 'Joggers', sub: 'Tapered & cuffs' },
  { id: 'flares', label: 'Flared Pants', sub: 'Bell hem' },
  { id: 'cropped', label: 'Culottes', sub: 'Cropped wide leg' },
  { id: 'jeans', label: 'Denim Jeans', sub: 'Folded cuff' },
  { id: 'cargo', label: 'Cargo Pants', sub: 'Side pockets' },
  { id: 'shorts', label: 'Sport Shorts', sub: 'Crew socks' },
  { id: 'greaves', label: 'Cyber Greaves', sub: 'Armored plates' },
  { id: 'slacks', label: 'Dress Slacks', sub: 'Sharp crease' },
  { id: 'pleated', label: 'Pleated Skirt', sub: 'Trim & socks' },
  { id: 'baggy', label: 'Street Baggy', sub: 'Wide & belt' },
  { id: 'leggings', label: 'Aero Leggings', sub: 'Neon contour' },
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
  { label: 'Cobalt', color: '#1d4ed8' },
  { label: 'Amber Clay', color: '#b45309' },
  { label: 'Plum', color: '#581c87' },
];

const PANTS_COLORS = [
  { label: 'Void Black', color: '#09090b' },
  { label: 'Obsidian', color: '#0f172a' },
  { label: 'Charcoal', color: '#27272a' },
  { label: 'Denim Blue', color: '#1e3a5f' },
  { label: 'Light Wash', color: '#475569' },
  { label: 'Olive Cargo', color: '#365314' },
  { label: 'Khaki Sand', color: '#786245' },
  { label: 'Snow White', color: '#e2e8f0' },
  { label: 'Deep Plum', color: '#3b0764' },
  { label: 'Burgundy', color: '#4c0519' },
  { label: 'Midnight Teal', color: '#0d4a4f' },
  { label: 'Slate Indigo', color: '#1e1b4b' },
];

const HAIR_STYLES = [
  { id: 'short', label: 'Short Crop' },
  { id: 'curtains', label: 'Curtain Cut' },
  { id: 'waves', label: 'Soft Waves' },
  { id: 'braids', label: 'Twin Braids' },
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
  { id: 'starclips', label: 'Star Clips' },
  { id: 'earrings', label: 'Orbit Hoops' },
  { id: 'glasses', label: 'Spectacles' },
  { id: 'sunglasses', label: 'Sunglasses' },
  { id: 'visor', label: 'Cyber Visor' },
  { id: 'cybermask', label: 'Cyber Mask' },
  { id: 'monocle', label: 'Monocle' },
  { id: 'goggles', label: 'Pilot Goggles' },
  { id: 'headband', label: 'Headband' },
  { id: 'cap', label: 'Street Cap' },
  { id: 'beanie', label: 'Knit Beanie' },
  { id: 'headphones', label: 'Headphones' },
  { id: 'crown', label: 'Gold Crown' },
  { id: 'tiara', label: 'Crystal Tiara' },
  { id: 'halo', label: 'Energy Halo' },
  { id: 'horns', label: 'Cyber Horns' },
  { id: 'catears', label: 'Cat Ears' },
  { id: 'antennas', label: 'Mech Antennas' },
  { id: 'samurai', label: 'Samurai Crest' },
];

const BACK_GEAR = [
  { id: 'none', label: 'None' },
  { id: 'butterfly', label: 'Prism Wings' },
  { id: 'star', label: 'Star Buddy' },
  { id: 'cape', label: 'Hero Cape' },
  { id: 'wings', label: 'Holo Wings' },
  { id: 'haloRing', label: 'Sun Ring' },
  { id: 'jetpack', label: 'Jetpack' },
  { id: 'thrusters', label: 'Mech Thrusters' },
  { id: 'backpack', label: 'Explorer Pack' },
  { id: 'shield', label: 'Cyber Shield' },
  { id: 'blades', label: 'Twin Blades' },
  { id: 'katana', label: 'Neon Katana' },
  { id: 'hoverdrone', label: 'Hover Drone' },
  { id: 'guitar', label: 'Synth Guitar' },
];

const HEAD_SHAPES = [
  { id: 'round', label: 'Round', sub: 'Classic' },
  { id: 'oval', label: 'Oval', sub: 'Balanced' },
  { id: 'square', label: 'Square', sub: 'Strong jaw' },
  { id: 'heart', label: 'Heart', sub: 'Tapered' },
  { id: 'diamond', label: 'Diamond', sub: 'Cheekbones' },
  { id: 'chiseled', label: 'Chiseled', sub: 'Heroic' },
];

const CHIN_STYLES = [
  { id: 'soft', label: 'Soft' },
  { id: 'pointed', label: 'Pointed' },
  { id: 'square', label: 'Square' },
  { id: 'cleft', label: 'Cleft' },
  { id: 'strong', label: 'Strong' },
];

const NOSE_STYLES = [
  { id: 'button', label: 'Button' },
  { id: 'cute', label: 'Cute Tip' },
  { id: 'pointed', label: 'Pointed' },
  { id: 'sculpted', label: 'Sculpted' },
  { id: 'broad', label: 'Broad' },
  { id: 'none', label: 'Minimal' },
];

const EYEBROW_STYLES = [
  { id: 'arched', label: 'Arched' },
  { id: 'soft', label: 'Soft' },
  { id: 'bold', label: 'Bold' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'none', label: 'None' },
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
    headShape: 'chiseled',
    chinStyle: 'strong',
    noseStyle: 'pointed',
    eyebrowStyle: 'sharp',
    clothingStyle: 'armor',
    outfitColor: '#0f172a',
    pantsStyle: 'greaves',
    pantsColor: '#1e293b',
    accessory: 'visor',
    backGear: 'katana',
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
    headShape: 'heart',
    chinStyle: 'pointed',
    noseStyle: 'cute',
    eyebrowStyle: 'arched',
    clothingStyle: 'kimono',
    outfitColor: '#f1f5f9',
    pantsStyle: 'pleated',
    pantsColor: '#1e1b4b',
    accessory: 'tiara',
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
    headShape: 'diamond',
    chinStyle: 'pointed',
    noseStyle: 'sculpted',
    eyebrowStyle: 'arched',
    clothingStyle: 'trench',
    outfitColor: '#312e81',
    pantsStyle: 'slacks',
    pantsColor: '#0f172a',
    accessory: 'horns',
    backGear: 'haloRing',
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
    headShape: 'square',
    chinStyle: 'cleft',
    noseStyle: 'sculpted',
    eyebrowStyle: 'bold',
    clothingStyle: 'bomber',
    outfitColor: '#1e293b',
    pantsStyle: 'cargo',
    pantsColor: '#365314',
    accessory: 'goggles',
    backGear: 'hoverdrone',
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
    headShape: 'oval',
    chinStyle: 'soft',
    noseStyle: 'broad',
    eyebrowStyle: 'bold',
    clothingStyle: 'tux',
    outfitColor: '#0f172a',
    pantsStyle: 'slacks',
    pantsColor: '#09090b',
    accessory: 'monocle',
    backGear: 'guitar',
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
    headShape: 'round',
    chinStyle: 'soft',
    noseStyle: 'button',
    eyebrowStyle: 'soft',
    clothingStyle: 'vest',
    outfitColor: '#115e59',
    pantsStyle: 'baggy',
    pantsColor: '#1e3a5f',
    accessory: 'cybermask',
    backGear: 'thrusters',
    auraEffect: 'sparkles',
    expression: 'chill',
  },
];

/* ─────────────────────────── SWATCH PICKER COMPONENT ─────────────────────────── */

function FeatureRow<T extends string>({ title, options, value, onChange, tone }: {
  title: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  tone: string;
}) {
  return (
    <div role="group" aria-label={title}>
      <div className="hh-avatar-studio-section-title">{title}</div>
      <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        {options.map(({ id, label }) => (
          <button key={id} type="button" className="hh-avatar-studio-option-btn" aria-pressed={value === id}
            style={value === id ? { color: tone, background: tone + '1c', borderColor: tone } : undefined}
            onClick={() => onChange(id)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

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
  const responsiveSize = `clamp(${Math.max(24, size - 12)}px, 6.8vw, ${size}px)`;
  return (
    <div style={{ display: 'flex', gap: 'clamp(6px, 1.8vw, 9px)', flexWrap: 'wrap', alignItems: 'center' }}>
      {swatches.map((sw) => {
        const isSelected = value.toLowerCase() === sw.color.toLowerCase();
        return (
          <button
            key={sw.color}
            type="button"
            onClick={() => onChange(sw.color)}
            title={sw.label}
            aria-label={sw.label}
            aria-pressed={isSelected}
            style={{
              width: responsiveSize,
              height: responsiveSize,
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
          width: responsiveSize,
          height: responsiveSize,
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
        <span style={{ fontSize: 'var(--text-body)', fontWeight: 900, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.75)' }}>+</span>
        <input
          type="color"
          aria-label="Pick a custom color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#06b6d4'}
          onChange={(e) => onChange(e.target.value)}
          style={{ position: 'absolute', opacity: 0, inset: 0, cursor: 'pointer', width: '100%', height: '100%' }}
        />
      </label>
    </div>
  );
}

/* ─────────────────────────── MAIN STUDIO PAGE ─────────────────────────── */

type StudioTab = 'tops' | 'pants' | 'hair' | 'face' | 'gear' | 'aura';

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
    headShape: 'round',
    chinStyle: 'soft',
    noseStyle: 'button',
    eyebrowStyle: 'arched',
    clothingStyle: 'hoodie',
    outfitColor: '#1e293b',
    pantsStyle: 'joggers',
    pantsColor: '#0f172a',
    accessory: 'none',
    backGear: 'none',
    auraEffect: 'ring',
    expression: 'happy',
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('tops');
  const [camFocus, setCamFocus] = useState<{ mode: 'full' | 'face' | 'legs' | 'back'; signal: number }>({
    mode: 'full',
    signal: 0,
  });
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const controlsBodyRef = useRef<HTMLDivElement>(null);

  // Reset desktop editor scroll position smoothly when switching tabs
  useEffect(() => {
    if (controlsBodyRef.current) {
      controlsBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeTab]);

  const focusCamera = (mode: 'full' | 'face' | 'legs' | 'back') => {
    setCamFocus((prev) => ({ mode, signal: prev.signal + 1 }));
  };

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
            headShape: data.customAvatar.headShape || 'round',
            chinStyle: data.customAvatar.chinStyle || 'soft',
            noseStyle: data.customAvatar.noseStyle || 'button',
            eyebrowStyle: data.customAvatar.eyebrowStyle || 'arched',
            outfitColor: data.customAvatar.outfitColor || '#1e293b',
            pantsStyle: data.customAvatar.pantsStyle || 'joggers',
            pantsColor: data.customAvatar.pantsColor || '#0f172a',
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
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const titles = ['Nova', 'Vortex', 'Kairo', 'Orion', 'Zephyr', 'Astra', 'Zenith', 'Sol', 'Valkyr', 'Echo', 'Lyra'];
    const roles = ['Hero', 'Runner', 'Sage', 'Scout', 'Pilot', 'Knight', 'Dreamer'];

    setAvatar({
      name: `${pick(titles)} ${pick(roles)}`,
      tone: pick(AURA_TONES).color,
      skin: pick(SKIN_TONES).color,
      hairStyle: pick(HAIR_STYLES).id,
      bodyStyle: pick(BODY_STYLES).id,
      eyeStyle: pick(EYE_STYLES).id,
      faceDetail: pick(FACE_DETAILS).id,
      hairColor: pick(HAIR_COLORS).color,
      hairHighlight: Math.random() < 0.35 ? pick(HAIR_COLORS).color : 'none',
      shoeStyle: pick(SHOES).id,
      eyesColor: pick(EYE_COLORS).color,
      headShape: pick(HEAD_SHAPES).id,
      chinStyle: pick(CHIN_STYLES).id,
      noseStyle: pick(NOSE_STYLES).id,
      eyebrowStyle: pick(EYEBROW_STYLES).id,
      clothingStyle: pick(TOP_STYLES).id,
      outfitColor: pick(OUTFIT_COLORS).color,
      pantsStyle: pick(PANTS_STYLES).id,
      pantsColor: pick(PANTS_COLORS).color,
      accessory: pick(ACCESSORIES).id,
      backGear: pick(BACK_GEAR).id,
      auraEffect: pick(AURA_EFFECTS).id,
      expression: pick(EXPRESSIONS).id,
    });
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', color: 'var(--ink)' }}>

      <main
        className="hh-page-main"
        style={{ maxWidth: 1240 }}
      >
        {/* Back Link & Header */}
        <div className="hh-avatar-studio-header">
          <Link href="/goals" className="hh-avatar-studio-back">
            <FiArrowLeft />
            <span>Back to Goals</span>
          </Link>

          <div className="hh-avatar-studio-header-row">
            <div style={{ minWidth: 0 }}>
              <h1 className="hh-avatar-studio-title">
                3D Avatar <span className="gradient-text">Studio</span>
              </h1>
              <p className="hh-avatar-studio-subtitle">
                Choose a look, try on gear, and see your companion in motion.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRandomize}
              className="hh-avatar-studio-surprise"
              style={{ boxShadow: `0 0 18px ${avatar.tone}22` }}
            >
              <FiShuffle style={{ fontSize: 'clamp(11px, 2.8vw, 14px)', color: avatar.tone }} />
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
                fontSize: 'var(--text-body)',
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

        {/* ── Main Studio Split Grid (Desktop: 2-col · Mobile: sticky 3D preview + live controls below) ── */}
        <div className="hh-avatar-studio-grid">
          {/* ── 3D Viewport (sticky on mobile so live edits stay visible!) ── */}
          <div className="hh-avatar-studio-preview">
            <div className="hh-avatar-studio-stage">
              <Avatar3DCanvas
                config={avatar}
                focusMode={camFocus.mode}
                focusSignal={camFocus.signal}
              />
            </div>
          </div>

          {/* ── Live 2D Preview + Curated Presets (left col on desktop, below controls on mobile) ── */}
          <div className="hh-avatar-studio-extras">
            {/* Live 2D Roadmap Badge Preview */}
            <div
              className="hh-avatar-studio-badge-card"
              style={{
                border: `1px solid ${avatar.tone}44`,
                boxShadow: `0 0 24px ${avatar.tone}14`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 2vw, 12px)', minWidth: 0 }}>
                <Avatar config={avatar} size={46} glow />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 'clamp(12px, 3vw, 14.5px)', fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {avatar.name || 'Unnamed Hero'}
                  </div>
                  <div style={{ fontSize: 'clamp(10px, 2.4vw, 11.5px)', color: 'var(--ink-muted)', marginTop: 1 }}>
                    2D Roadmap Pin & Leaderboard Preview
                  </div>
                </div>
              </div>

              <span
                style={{
                  background: `${avatar.tone}22`,
                  color: avatar.tone,
                  padding: 'clamp(3px, 1vw, 5px) clamp(9px, 2vw, 12px)',
                  borderRadius: 20,
                  fontSize: 'clamp(9.5px, 2.4vw, 11.5px)',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  border: `1px solid ${avatar.tone}44`,
                  whiteSpace: 'nowrap',
                }}
              >
                <HiSparkles style={{ fontSize: 12 }} />
                <span>Live Sync</span>
              </span>
            </div>

            {/* Quick Inspiration Presets */}
            <div className="hh-avatar-studio-presets-card">
              <div
                style={{
                  fontSize: 'clamp(9.5px, 2.4vw, 11.5px)',
                  fontWeight: 800,
                  color: 'var(--ink-muted)',
                  marginBottom: 'clamp(7px, 1.5vw, 10px)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                Curated Hero Archetypes
              </div>
              <div className="hh-avatar-studio-presets-grid">
                {PRESETS.map((p) => {
                  const isActive = avatar.name === p.name && avatar.clothingStyle === p.clothingStyle;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      className="hh-avatar-studio-preset-btn"
                      onClick={() => setAvatar({ ...p })}
                      style={{
                        background: isActive ? `${p.tone}1c` : 'var(--bg)',
                        border: `1.5px solid ${isActive ? p.tone : 'var(--line)'}`,
                      }}
                    >
                      <Avatar config={p} size={30} glow={isActive} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 'clamp(10px, 2.5vw, 12px)', fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: 'clamp(9px, 2.2vw, 10.5px)', fontWeight: 600, color: p.tone, textTransform: 'capitalize', opacity: 0.9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {p.clothingStyle} · {p.backGear !== 'none' ? p.backGear : p.auraEffect}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Right Column: Studio Controls Panel (pinned header/footer + scrollable middle on desktop) ── */}
          <div className="hh-avatar-studio-controls">
            {/* Pinned Top: Hero Name + 5-Tab Navigation */}
            <div className="hh-avatar-studio-controls-top">
              <div>
                <label className="hh-avatar-studio-label">
                  <FiTag style={{ color: avatar.tone }} />
                  <span>Companion Hero Name</span>
                </label>
                <input
                  type="text"
                  className="hh-avatar-studio-input"
                  value={avatar.name}
                  maxLength={30}
                  onChange={(e) => setAvatar((a) => ({ ...a, name: e.target.value }))}
                  placeholder="Give your companion a name (e.g. Astra)"
                />
              </div>

              <div role="group" aria-label="Starter looks" style={{
                display: 'grid', gridTemplateColumns: 'auto repeat(3, minmax(0, 1fr))',
                alignItems: 'center', gap: 5,
              }}>
                <span style={{ fontWeight: 700, color: 'var(--ink-muted)', fontSize: 'var(--text-xs)', marginRight: 4 }}>Starter look</span>
                {LOOKS.map(({ label, ...look }) => {
                  const selected = Object.entries(look).every(([key, value]) =>
                    (avatar[key as keyof AvatarConfig] ?? LOOKS[0][key as keyof typeof look]) === value
                  );
                  return (
                    <button key={label} type="button" aria-pressed={selected}
                      className="hh-avatar-studio-option-btn"
                      style={{
                        padding: '7px 2px', minWidth: 0,
                        color: selected ? 'var(--brand)' : 'var(--ink)',
                        background: selected ? 'var(--brand-soft)' : 'var(--bg)',
                        borderColor: selected ? 'var(--brand)' : 'var(--line)',
                      }}
                      title="Apply body, face, hair, top and pants. Keep current colors, shoes and gear."
                      onClick={() => {
                        setAvatar(prev => ({ ...prev, ...look }));
                        focusCamera('full');
                      }}>
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* 6-Tab Studio Navigation (Top & Pants separated!) */}
              <div className="hh-avatar-studio-tabs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>
                {(
                  [
                    { id: 'tops', label: 'Top', icon: FiShield, focus: 'full' as const },
                    { id: 'pants', label: 'Pants', icon: FiTag, focus: 'legs' as const },
                    { id: 'hair', label: 'Hair', icon: FiSliders, focus: 'face' as const },
                    { id: 'face', label: 'Face', icon: FiEye, focus: 'face' as const },
                    { id: 'gear', label: 'Gear', icon: FiSmile, focus: 'full' as const },
                    { id: 'aura', label: 'Aura', icon: FiZap, focus: 'full' as const },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className="hh-avatar-studio-tab"
                      onClick={() => {
                        setActiveTab(tab.id);
                        focusCamera(tab.focus);
                      }}
                      style={{
                        border: isActive ? `1px solid ${avatar.tone}55` : '1px solid transparent',
                        background: isActive ? 'var(--surface)' : 'transparent',
                        color: isActive ? avatar.tone : 'var(--ink-muted)',
                        fontWeight: isActive ? 800 : 600,
                      }}
                    >
                      <Icon />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Options Body (desktop scrolls only here!) */}
            <div ref={controlsBodyRef} className="hh-avatar-studio-controls-body">

            {/* ── TAB 1: TOPS ── */}
            {activeTab === 'tops' && (
              <div style={{ display: 'grid', gap: 16 }}>
                <FeatureRow title="Body build" options={BODY_STYLES} tone={avatar.tone}
                  value={avatar.bodyStyle || 'classic'} onChange={bodyStyle => setAvatar(a => ({ ...a, bodyStyle }))} />
                <div>
                  <div className="hh-avatar-studio-section-title">
                    Top Style ({TOP_STYLES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {TOP_STYLES.map((os) => {
                      const isSelected = (avatar.clothingStyle || 'hoodie') === os.id;
                      return (
                        <button
                          key={os.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          onClick={() => setAvatar((a) => ({ ...a, clothingStyle: os.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          <div className="hh-avatar-studio-card-title">{os.label}</div>
                          <div className="hh-avatar-studio-card-sub">{os.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
                    Top Color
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

            {/* ── TAB 2: PANTS & BOTTOMS ── */}
            {activeTab === 'pants' && (
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <div className="hh-avatar-studio-section-title">Footwear</div>
                  <div className="hh-avatar-studio-option-grid">
                    {SHOES.map(({ id, label }) => {
                      const selected = (avatar.shoeStyle || 'auto') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          aria-pressed={selected}
                          onClick={() => setAvatar(a => ({ ...a, shoeStyle: id }))}
                          style={selected ? { color: avatar.tone, borderColor: avatar.tone, background: avatar.tone + '1c' } : undefined}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="hh-avatar-studio-section-title">
                    Pants &amp; Bottoms ({PANTS_STYLES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {PANTS_STYLES.map((ps) => {
                      const isSelected = (avatar.pantsStyle || 'joggers') === ps.id;
                      return (
                        <button
                          key={ps.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          onClick={() => {
                            setAvatar((a) => ({ ...a, pantsStyle: ps.id }));
                            focusCamera('legs');
                          }}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          <div className="hh-avatar-studio-card-title">{ps.label}</div>
                          <div className="hh-avatar-studio-card-sub">{ps.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
                    Pants Color
                  </div>
                  <ColorPaletteRow
                    swatches={PANTS_COLORS}
                    value={avatar.pantsColor || '#0f172a'}
                    onChange={(color) => setAvatar((a) => ({ ...a, pantsColor: color }))}
                    glowColor={avatar.tone}
                  />
                </div>
              </div>
            )}

            {/* ── TAB 2: HAIR ── */}
            {activeTab === 'hair' && (
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <div className="hh-avatar-studio-section-title">
                    Hairstyle Cut ({HAIR_STYLES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {HAIR_STYLES.map((hs) => {
                      const isSelected = avatar.hairStyle === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => setAvatar((a) => ({ ...a, hairStyle: hs.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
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
                    <div className="hh-avatar-studio-section-title">
                      Hair Color
                    </div>
                    <ColorPaletteRow
                      swatches={HAIR_COLORS}
                      value={avatar.hairColor}
                      onChange={(color) => setAvatar((a) => ({ ...a, hairColor: color }))}
                      glowColor={avatar.tone}
                    />
                    <div className="hh-avatar-studio-section-title" style={{ marginTop: 16 }}>
                      Hair highlights
                      <button
                        type="button"
                        className="hh-avatar-studio-option-btn"
                        style={{ marginLeft: 12, padding: '4px 10px' }}
                        disabled={!avatar.hairHighlight || avatar.hairHighlight === 'none'}
                        onClick={() => setAvatar(a => ({ ...a, hairHighlight: 'none' }))}
                      >
                        Clear
                      </button>
                    </div>
                    <ColorPaletteRow
                      swatches={HAIR_COLORS}
                      value={avatar.hairHighlight || 'none'}
                      onChange={(hairHighlight) => setAvatar(a => ({ ...a, hairHighlight }))}
                      glowColor={avatar.tone}
                    />
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: FACE, SCULPT & EXPRESSIONS ── */}
            {activeTab === 'face' && (
              <div style={{ display: 'grid', gap: 16 }}>
                <FeatureRow title="Eye shape" options={EYE_STYLES} tone={avatar.tone}
                  value={avatar.eyeStyle || 'round'} onChange={eyeStyle => setAvatar(a => ({ ...a, eyeStyle }))} />
                <FeatureRow title="Facial details" options={FACE_DETAILS} tone={avatar.tone}
                  value={avatar.faceDetail || 'none'} onChange={faceDetail => setAvatar(a => ({ ...a, faceDetail }))} />
                <div>
                  <div className="hh-avatar-studio-section-title">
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
                  <div className="hh-avatar-studio-section-title">
                    Head Shape ({HEAD_SHAPES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {HEAD_SHAPES.map((hs) => {
                      const isSelected = (avatar.headShape || 'round') === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          onClick={() => setAvatar((a) => ({ ...a, headShape: hs.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            textAlign: 'center',
                          }}
                        >
                          <div className="hh-avatar-studio-card-title">{hs.label}</div>
                          <div className="hh-avatar-studio-card-sub">{hs.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
                    Chin & Jawline ({CHIN_STYLES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {CHIN_STYLES.map((cs) => {
                      const isSelected = (avatar.chinStyle || 'soft') === cs.id;
                      return (
                        <button
                          key={cs.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => setAvatar((a) => ({ ...a, chinStyle: cs.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                          }}
                        >
                          {cs.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
                    Nose Shape ({NOSE_STYLES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {NOSE_STYLES.map((ns) => {
                      const isSelected = (avatar.noseStyle || 'button') === ns.id;
                      return (
                        <button
                          key={ns.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => setAvatar((a) => ({ ...a, noseStyle: ns.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                          }}
                        >
                          {ns.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
                    Eyebrow Style ({EYEBROW_STYLES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {EYEBROW_STYLES.map((eb) => {
                      const isSelected = (avatar.eyebrowStyle || 'arched') === eb.id;
                      return (
                        <button
                          key={eb.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => setAvatar((a) => ({ ...a, eyebrowStyle: eb.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                          }}
                        >
                          {eb.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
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
                  <div className="hh-avatar-studio-section-title">
                    Facial Expression (Live 3D)
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {EXPRESSIONS.map((exp) => {
                      const isSelected = (avatar.expression || 'happy') === exp.id;
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => setAvatar((a) => ({ ...a, expression: exp.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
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
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <div className="hh-avatar-studio-section-title">
                    Headgear & Eyewear ({ACCESSORIES.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {ACCESSORIES.map((acc) => {
                      const isSelected = (avatar.accessory || 'none') === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => {
                            setAvatar((a) => ({ ...a, accessory: acc.id }));
                            focusCamera('face');
                          }}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                          }}
                        >
                          {acc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="hh-avatar-studio-section-title">
                    Back Gear ({BACK_GEAR.length}) <span style={{ color: 'var(--ink-subtle)', fontWeight: 600, fontSize: 'var(--text-xs)' }}>(auto-rotates to admire!)</span>
                  </div>
                  <div className="hh-avatar-studio-option-grid">
                    {BACK_GEAR.map((bg) => {
                      const isSelected = (avatar.backGear || 'none') === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          onClick={() => {
                            setAvatar((a) => ({ ...a, backGear: bg.id }));
                            focusCamera(['none', 'star', 'hoverdrone'].includes(bg.id) ? 'full' : 'back');
                          }}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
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
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <div className="hh-avatar-studio-section-title" style={{ marginBottom: 4 }}>
                    Energy Accent & Glow Color
                  </div>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', marginBottom: 11 }}>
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
                  <div className="hh-avatar-studio-section-title">
                    Animated 3D Aura Effect
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {AURA_EFFECTS.map((fx) => {
                      const isSelected = (avatar.auraEffect || 'ring') === fx.id;
                      return (
                        <button
                          key={fx.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          onClick={() => setAvatar((a) => ({ ...a, auraEffect: fx.id }))}
                          style={{
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          <div className="hh-avatar-studio-card-title">{fx.label}</div>
                          <div className="hh-avatar-studio-card-sub">{fx.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            </div>

            {/* ── Pinned Footer: Save Actions ── */}
            <div className="hh-avatar-studio-controls-footer">
              {!authLoading && !user ? (
                <>
                  <a
                    href="/auth/login?returnTo=%2Favatar"
                    className="hh-avatar-studio-save-primary"
                    style={{ boxShadow: `0 6px 22px ${avatar.tone}44` }}
                  >
                    <FiLogIn style={{ fontSize: 'clamp(14px, 3.6vw, 17px)' }} />
                    <span>Sign In to Save Your Avatar</span>
                  </a>
                  <p style={{ fontSize: 'clamp(10px, 2.5vw, 11.5px)', color: 'var(--ink-muted)', textAlign: 'center' }}>
                    Preview freely — sign in to save your companion & use it on goals.
                  </p>
                </>
              ) : (
                <>
                  <motion.button
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    type="button"
                    className="hh-avatar-studio-save-primary"
                    onClick={() => handleSaveAvatar()}
                    disabled={saving || authLoading}
                    style={{
                      cursor: saving || authLoading ? 'not-allowed' : 'pointer',
                      opacity: saving || authLoading ? 0.7 : 1,
                      boxShadow: `0 6px 22px ${avatar.tone}44`,
                    }}
                  >
                    <FiCheck style={{ fontSize: 'clamp(14px, 3.6vw, 17px)' }} />
                    <span>{saving ? 'Saving Companion...' : 'Save as Active Companion'}</span>
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    type="button"
                    className="hh-avatar-studio-save-secondary"
                    onClick={() => handleSaveAvatar('/goals/new')}
                    disabled={saving || authLoading}
                    style={{ cursor: saving || authLoading ? 'not-allowed' : 'pointer' }}
                  >
                    <FiPlusCircle style={{ fontSize: 'clamp(13px, 3.4vw, 15px)', color: avatar.tone }} />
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
