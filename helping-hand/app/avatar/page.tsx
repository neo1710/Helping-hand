'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  FiRotateCcw,
  FiRotateCw,
  FiStar,
  FiUser,
  FiLayers,
  FiPlay,
  FiBookmark,
  FiTrash2,
  FiLogIn,
  FiInfo,
} from 'react-icons/fi';
import { useUser } from '@auth0/nextjs-auth0/client';
import Avatar, { AvatarConfig } from '@/components/Avatar';
import { BODY_STYLE_LIST } from '@/components/AvatarAnatomy';
import { FULL_OUTFIT_LIST, FULL_OUTFITS } from '@/components/AvatarOutfits';
import { ANIMATION_PRESETS, type CameraFocusMode } from '@/components/Avatar3DCanvas';
import {
  BodySilhouetteIcon,
  FaceSilhouetteIcon,
  GarmentThumbIcon,
} from '@/components/AvatarThumbnails';
import { Canvas3DSkeleton } from '@/components/Skeleton';
import { useRealtime } from '@/components/RealtimeProvider';

const Avatar3DCanvas = dynamic(() => import('@/components/Avatar3DCanvas'), {
  ssr: false,
  loading: () => (
    <Canvas3DSkeleton height="100%" borderRadius={24} label="Initializing 3D Studio V3..." />
  ),
});

/* ─────────────────────────── DATA CATALOGS ─────────────────────────── */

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

const LIP_COLORS = [
  { label: 'Natural', color: 'auto' },
  { label: 'Soft Rose', color: '#e17f93' },
  { label: 'Coral Peach', color: '#e07a6c' },
  { label: 'Berry', color: '#9f1239' },
  { label: 'Crimson', color: '#be123c' },
  { label: 'Plum', color: '#6b21a8' },
  { label: 'Nude Cocoa', color: '#a1625c' },
];

const TOP_STYLES = [
  { id: 'hoodie', label: 'Oversized Hoodie', sub: 'Knit · soft', group: 'Casual' },
  { id: 'tshirt', label: 'Classic T-Shirt', sub: 'Cotton · clean', group: 'Casual' },
  { id: 'graphic_tee', label: 'Graphic T-Shirt', sub: 'Cotton · emblem', group: 'Casual' },
  { id: 'cardigan', label: 'Cozy Cardigan', sub: 'Knit · layered', group: 'Cozy' },
  { id: 'sweater', label: 'Oversized Sweater', sub: 'Knit · ribbed', group: 'Cozy' },
  { id: 'turtleneck', label: 'Turtleneck', sub: 'Knit · sculpted', group: 'Cozy' },
  { id: 'floral_blouse', label: 'Floral Blouse', sub: 'Silk · blossoms', group: 'Chic' },
  { id: 'puff_blouse', label: 'Puff-Sleeve Blouse', sub: 'Silk · ruffled', group: 'Chic' },
  { id: 'blouse', label: 'Bow Blouse', sub: 'Silk · ribbon', group: 'Chic' },
  { id: 'wrap', label: 'Wrap Top', sub: 'Soft · tie waist', group: 'Chic' },
  { id: 'kurti', label: 'Kurti', sub: 'Embroidered flare', group: 'Ethnic' },
  { id: 'kimono', label: 'Cyber Kimono', sub: 'Obi sash wrap', group: 'Ethnic' },
  { id: 'crop_jacket', label: 'Crop Jacket', sub: 'Denim · layered', group: 'Jackets' },
  { id: 'denim', label: 'Denim Jacket', sub: 'Denim · stitched', group: 'Jackets' },
  { id: 'leather_jacket', label: 'Leather Jacket', sub: 'Leather · biker', group: 'Jackets' },
  { id: 'bomber', label: 'Bomber Jacket', sub: 'Quilted zip', group: 'Jackets' },
  { id: 'jacket', label: 'Varsity Jacket', sub: 'Layered street', group: 'Jackets' },
  { id: 'trench', label: 'Trench Coat', sub: 'Belted noir', group: 'Jackets' },
  { id: 'windbreaker', label: 'Windbreaker', sub: 'Chevron zip', group: 'Sport' },
  { id: 'jersey', label: 'Track Runner', sub: 'Athletic stripe', group: 'Sport' },
  { id: 'tank', label: 'Tank Top', sub: 'Scoop neck', group: 'Sport' },
  { id: 'halter', label: 'Halter Top', sub: 'High neckline', group: 'Chic' },
  { id: 'formal_shirt', label: 'Formal Shirt', sub: 'Collar & tie', group: 'Formal' },
  { id: 'tux', label: 'Crisp Suit', sub: 'Bow tie chic', group: 'Formal' },
  { id: 'vest', label: 'Tech Vest', sub: 'Utility harness', group: 'Sci-Fi' },
  { id: 'armor', label: 'Cyber Armor', sub: 'Metal · core', group: 'Sci-Fi' },
  { id: 'robe', label: 'Astral Cloak', sub: 'Rune mantle', group: 'Fantasy' },
  { id: 'sailor', label: 'Sailor Top', sub: 'Ribbon collar', group: 'Casual' },
];

const BOTTOM_STYLES = [
  { id: 'skinny_jeans', label: 'Skinny Jeans', sub: 'Denim · fitted', group: 'Jeans' },
  { id: 'jeans', label: 'Straight-Fit Jeans', sub: 'Denim · cuff', group: 'Jeans' },
  { id: 'wide_jeans', label: 'Wide-Leg Jeans', sub: 'Denim · relaxed', group: 'Jeans' },
  { id: 'cargo', label: 'Cargo Pants', sub: 'Side pockets', group: 'Street' },
  { id: 'joggers', label: 'Joggers', sub: 'Tapered cuffs', group: 'Street' },
  { id: 'baggy', label: 'Street Baggy', sub: 'Wide & belt', group: 'Street' },
  { id: 'shorts', label: 'Shorts', sub: 'Athletic cut', group: 'Sport' },
  { id: 'leggings', label: 'Leggings', sub: 'Contour fit', group: 'Sport' },
  { id: 'pleated', label: 'Pleated Skirt', sub: 'Sharp pleats', group: 'Skirts' },
  { id: 'denim_skirt', label: 'Denim Skirt', sub: 'Denim · A-line', group: 'Skirts' },
  { id: 'long_skirt', label: 'Long Skirt', sub: 'Flowing hem', group: 'Skirts' },
  { id: 'tiered', label: 'Tiered Skirt', sub: 'Layered flounce', group: 'Skirts' },
  { id: 'palazzo', label: 'Palazzo Pants', sub: 'Wide flowy leg', group: 'Chic' },
  { id: 'slacks', label: 'Formal Trousers', sub: 'Crisp crease', group: 'Chic' },
  { id: 'flares', label: 'Flared Pants', sub: 'Bell hem', group: 'Chic' },
  { id: 'cropped', label: 'Culottes', sub: 'Cropped wide', group: 'Chic' },
  { id: 'greaves', label: 'Cyber Greaves', sub: 'Metal armor', group: 'Sci-Fi' },
];

const SHOE_STYLES = [
  { id: 'auto', label: 'Match Outfit' },
  { id: 'sneakers', label: 'Casual Sneakers' },
  { id: 'runner', label: 'Running Shoes' },
  { id: 'high', label: 'High Tops' },
  { id: 'ankle_boots', label: 'Ankle Boots' },
  { id: 'combat_boots', label: 'Combat Boots' },
  { id: 'flats', label: 'Ballet Flats' },
  { id: 'platforms', label: 'Platform Shoes' },
  { id: 'formal', label: 'Formal Shoes' },
  { id: 'fantasy_boots', label: 'Fantasy Boots' },
  { id: 'boots', label: 'Trail Boots' },
];

const OUTFIT_COLORS = [
  { label: 'Obsidian', color: '#0f172a' },
  { label: 'Slate Navy', color: '#1e293b' },
  { label: 'Graphite', color: '#374151' },
  { label: 'Snow White', color: '#f1f5f9' },
  { label: 'Blush Rose', color: '#fda4af' },
  { label: 'Crimson', color: '#881337' },
  { label: 'Plum', color: '#581c87' },
  { label: 'Royal Indigo', color: '#312e81' },
  { label: 'Deep Teal', color: '#115e59' },
  { label: 'Ocean Cyan', color: '#0e7490' },
  { label: 'Forest', color: '#14532d' },
  { label: 'Espresso', color: '#451a03' },
  { label: 'Cobalt', color: '#1d4ed8' },
  { label: 'Amber Clay', color: '#b45309' },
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
  { label: 'Rose Quartz', color: '#fb7185' },
];

const HAIR_STYLES = [
  { id: 'long', label: 'Long Straight' },
  { id: 'waves', label: 'Wavy Hair' },
  { id: 'curly', label: 'Curly Hair' },
  { id: 'bob', label: 'Short Bob' },
  { id: 'shoulder', label: 'Shoulder-Length' },
  { id: 'ponytail', label: 'High Ponytail' },
  { id: 'twin_ponytails', label: 'Twin Ponytails' },
  { id: 'braids', label: 'Braided Hair' },
  { id: 'messy_bun', label: 'Messy Bun' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'twinbuns', label: 'Space Buns' },
  { id: 'curtains', label: 'Side-Swept' },
  { id: 'undercut', label: 'Undercut' },
  { id: 'quiff', label: 'Quiff' },
  { id: 'short', label: 'Textured Crop' },
  { id: 'spiky', label: 'Spiky Hair' },
  { id: 'short_curly', label: 'Short Curly' },
  { id: 'mohawk', label: 'Mohawk' },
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
  { label: 'Platinum', color: '#e2e8f0' },
  { label: 'Silver Mist', color: '#94a3b8' },
  { label: 'Neon Cyan', color: '#06b6d4' },
  { label: 'Electric Violet', color: '#8b5cf6' },
  { label: 'Bubblegum Pink', color: '#ec4899' },
  { label: 'Ruby Crimson', color: '#e11d48' },
  { label: 'Emerald', color: '#10b981' },
];

const EYE_COLORS = [
  { label: 'Deep Obsidian', color: '#1a1a2e' },
  { label: 'Warm Brown', color: '#5c3a21' },
  { label: 'Warm Hazel', color: '#b45309' },
  { label: 'Emerald Jade', color: '#059669' },
  { label: 'Sky Azure', color: '#0284c7' },
  { label: 'Neon Cyan', color: '#22d3ee' },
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
  { id: 'earrings', label: 'Earrings' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'sunglasses', label: 'Sunglasses' },
  { id: 'starclips', label: 'Hair Clips' },
  { id: 'hairbow', label: 'Hair Bow' },
  { id: 'headband', label: 'Headband' },
  { id: 'headphones', label: 'Headphones' },
  { id: 'cap', label: 'Street Cap' },
  { id: 'beanie', label: 'Knit Beanie' },
  { id: 'fedora', label: 'Fedora Hat' },
  { id: 'visor', label: 'Cyber Visor' },
  { id: 'cybermask', label: 'Cyber Mask' },
  { id: 'monocle', label: 'Monocle' },
  { id: 'goggles', label: 'Pilot Goggles' },
  { id: 'crown', label: 'Gold Crown' },
  { id: 'tiara', label: 'Crystal Tiara' },
  { id: 'halo', label: 'Energy Halo' },
  { id: 'horns', label: 'Cyber Horns' },
  { id: 'catears', label: 'Cat Ears' },
  { id: 'antennas', label: 'Mech Antennas' },
  { id: 'samurai', label: 'Samurai Crest' },
];

const EXTRA_ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'necklace', label: 'Pendant' },
  { id: 'choker', label: 'Choker' },
  { id: 'pearl_necklace', label: 'Pearls' },
  { id: 'scarf', label: 'Scarf' },
];

const HAND_ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'watch', label: 'Watch' },
  { id: 'bracelet', label: 'Bracelet' },
  { id: 'bangles', label: 'Bangles' },
];

const BAG_ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'handbag', label: 'Handbag' },
  { id: 'crossbody', label: 'Crossbody' },
];

const BACK_GEAR = [
  { id: 'none', label: 'None' },
  { id: 'backpack', label: 'Backpack' },
  { id: 'butterfly', label: 'Prism Wings' },
  { id: 'star', label: 'Star Buddy' },
  { id: 'cape', label: 'Hero Cape' },
  { id: 'wings', label: 'Holo Wings' },
  { id: 'haloRing', label: 'Sun Ring' },
  { id: 'jetpack', label: 'Jetpack' },
  { id: 'thrusters', label: 'Mech Thrusters' },
  { id: 'shield', label: 'Cyber Shield' },
  { id: 'blades', label: 'Twin Blades' },
  { id: 'katana', label: 'Neon Katana' },
  { id: 'hoverdrone', label: 'Hover Drone' },
  { id: 'guitar', label: 'Synth Guitar' },
];

const HEAD_SHAPES = [
  { id: 'oval', label: 'Soft Oval', sub: 'Balanced' },
  { id: 'round', label: 'Round', sub: 'Gentle curves' },
  { id: 'heart', label: 'Heart', sub: 'Tapered chin' },
  { id: 'diamond', label: 'Diamond', sub: 'Cheekbones' },
  { id: 'square', label: 'Rounded Square', sub: 'Defined jaw' },
  { id: 'chiseled', label: 'Angular', sub: 'Sculpted' },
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

const EYE_STYLES = [
  { id: 'round', label: 'Oval' },
  { id: 'almond', label: 'Almond' },
  { id: 'soft_almond', label: 'Soft Almond' },
  { id: 'lash', label: 'Lashes' },
  { id: 'sharp', label: 'Sharp' },
] as const;

const FACE_DETAILS = [
  { id: 'none', label: 'Natural' },
  { id: 'freckles', label: 'Freckles' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'moustache', label: 'Moustache' },
  { id: 'beard', label: 'Beard' },
] as const;

const EXPRESSIONS = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
  { id: 'confident', label: 'Confident' },
  { id: 'chill', label: 'Relaxed' },
  { id: 'excited', label: 'Excited' },
  { id: 'determined', label: 'Determined' },
];

const AURA_EFFECTS = [
  { id: 'none', label: 'Pure Studio', desc: 'Clean showcase' },
  { id: 'ring', label: 'Gyro Rings', desc: 'Orbiting neon' },
  { id: 'orbs', label: 'Spirit Orbs', desc: 'Floating light' },
  { id: 'sparkles', label: 'Starlight', desc: 'Rising dust' },
  { id: 'flames', label: 'Solar Pulse', desc: 'Rising embers' },
];

/* ─────────────────────────── 12 CURATED V3 PRESETS ─────────────────────────── */
const PRESETS: AvatarConfig[] = [
  {
    name: 'Cyber Blade', bodyStyle: 'athletic', tone: '#06b6d4', skin: '#f0c4a0',
    headShape: 'chiseled', chinStyle: 'strong', noseStyle: 'pointed', eyebrowStyle: 'sharp', eyeStyle: 'sharp',
    hairStyle: 'spiky', hairColor: '#181412', hairHighlight: '#06b6d4', eyesColor: '#22d3ee',
    fullOutfit: 'cyber_heroine', clothingStyle: 'armor', outfitColor: '#0f172a', pantsStyle: 'greaves', pantsColor: '#1e293b',
    accessory: 'visor', backGear: 'katana', auraEffect: 'ring', expression: 'confident',
  },
  {
    name: 'Cozy Companion', bodyStyle: 'petite', tone: '#14b8a6', skin: '#fce4d6',
    headShape: 'round', chinStyle: 'soft', noseStyle: 'cute', eyebrowStyle: 'soft', eyeStyle: 'round', blushEnabled: true,
    hairStyle: 'messy_bun', hairColor: '#573319', eyesColor: '#5c3a21',
    fullOutfit: 'none', clothingStyle: 'cardigan', outfitColor: '#115e59', pantsStyle: 'skinny_jeans', pantsColor: '#1e3a5f', shoeStyle: 'sneakers',
    accessory: 'glasses', extraAccessory: 'scarf', backGear: 'backpack', auraEffect: 'sparkles', expression: 'happy',
  },
  {
    name: 'Streetwear Heroine', bodyStyle: 'female', tone: '#ec4899', skin: '#e0a982',
    headShape: 'heart', chinStyle: 'soft', noseStyle: 'cute', eyebrowStyle: 'arched', eyeStyle: 'lash', eyeliner: true, lipColor: '#be123c',
    hairStyle: 'twin_ponytails', hairColor: '#181412', hairHighlight: '#ec4899', eyesColor: '#1a1a2e',
    fullOutfit: 'none', clothingStyle: 'crop_jacket', outfitColor: '#0f172a', pantsStyle: 'wide_jeans', pantsColor: '#1e3a5f', shoeStyle: 'platforms',
    accessory: 'headphones', handAccessory: 'bracelet', backGear: 'none', auraEffect: 'ring', expression: 'confident',
  },
  {
    name: 'Celestial Princess', bodyStyle: 'female', tone: '#a855f7', skin: '#fce4d6',
    headShape: 'oval', chinStyle: 'pointed', noseStyle: 'cute', eyebrowStyle: 'arched', eyeStyle: 'soft_almond', eyeliner: true, lipColor: '#e17f93',
    hairStyle: 'waves', hairColor: '#e2e8f0', hairHighlight: '#c084fc', eyesColor: '#7c3aed',
    fullOutfit: 'evening_dress', clothingStyle: 'halter', outfitColor: '#581c87', pantsStyle: 'evening', pantsColor: '#4c1d95',
    accessory: 'tiara', extraAccessory: 'pearl_necklace', backGear: 'butterfly', auraEffect: 'sparkles', expression: 'happy',
  },
  {
    name: 'Urban Explorer', bodyStyle: 'tapered', tone: '#f59e0b', skin: '#c98e66',
    headShape: 'square', chinStyle: 'cleft', noseStyle: 'sculpted', eyebrowStyle: 'bold', eyeStyle: 'almond', faceDetail: 'stubble',
    hairStyle: 'quiff', hairColor: '#2b2118', eyesColor: '#b45309',
    fullOutfit: 'explorer', clothingStyle: 'vest', outfitColor: '#4d7c0f', pantsStyle: 'cargo', pantsColor: '#365314', shoeStyle: 'boots',
    accessory: 'goggles', handAccessory: 'watch', backGear: 'hoverdrone', auraEffect: 'none', expression: 'confident',
  },
  {
    name: 'Elegant Muse', bodyStyle: 'curvy', tone: '#fb7185', skin: '#f0c4a0',
    headShape: 'diamond', chinStyle: 'soft', noseStyle: 'pointed', eyebrowStyle: 'arched', eyeStyle: 'lash', eyeliner: true, lipColor: '#be123c',
    hairStyle: 'shoulder', hairColor: '#2b2118', eyesColor: '#059669',
    fullOutfit: 'none', clothingStyle: 'puff_blouse', outfitColor: '#f1f5f9', pantsStyle: 'palazzo', pantsColor: '#0f172a', shoeStyle: 'flats',
    accessory: 'earrings', extraAccessory: 'necklace', bagAccessory: 'handbag', backGear: 'none', auraEffect: 'none', expression: 'chill',
  },
  {
    name: 'Desi Diva', bodyStyle: 'curvy', tone: '#f59e0b', skin: '#c98e66',
    headShape: 'oval', chinStyle: 'soft', noseStyle: 'sculpted', eyebrowStyle: 'arched', eyeStyle: 'lash', eyeliner: true, lipColor: '#9f1239',
    hairStyle: 'braids', hairColor: '#181412', eyesColor: '#5c3a21',
    fullOutfit: 'indian_traditional', clothingStyle: 'indian_traditional', outfitColor: '#9f1239', pantsStyle: 'indian', pantsColor: '#881337',
    accessory: 'earrings', extraAccessory: 'necklace', handAccessory: 'bangles', backGear: 'none', auraEffect: 'sparkles', expression: 'happy',
  },
  {
    name: 'Fitness Champion', bodyStyle: 'athletic', tone: '#10b981', skin: '#8d5a3b',
    headShape: 'chiseled', chinStyle: 'strong', noseStyle: 'broad', eyebrowStyle: 'bold', eyeStyle: 'almond',
    hairStyle: 'short_curly', hairColor: '#181412', eyesColor: '#5c3a21',
    fullOutfit: 'tracksuit', clothingStyle: 'windbreaker', outfitColor: '#0f766e', pantsStyle: 'joggers', pantsColor: '#0f172a', shoeStyle: 'runner',
    accessory: 'headband', handAccessory: 'watch', backGear: 'none', auraEffect: 'orbs', expression: 'determined',
  },
  {
    name: 'Fantasy Guardian', bodyStyle: 'broad', tone: '#fbbf24', skin: '#a0633b',
    headShape: 'square', chinStyle: 'strong', noseStyle: 'sculpted', eyebrowStyle: 'bold', eyeStyle: 'sharp', faceDetail: 'beard',
    hairStyle: 'dreads', hairColor: '#181412', eyesColor: '#fbbf24',
    fullOutfit: 'fantasy_warrior', clothingStyle: 'leather_jacket', outfitColor: '#3f2e21', pantsStyle: 'greaves', pantsColor: '#1e293b', shoeStyle: 'fantasy_boots',
    accessory: 'crown', backGear: 'shield', auraEffect: 'flames', expression: 'determined',
  },
  {
    name: 'Neon Rebel', bodyStyle: 'slim', tone: '#06b6d4', skin: '#f0c4a0',
    headShape: 'heart', chinStyle: 'pointed', noseStyle: 'button', eyebrowStyle: 'sharp', eyeStyle: 'sharp', eyeliner: true,
    hairStyle: 'undercut', hairColor: '#8b5cf6', hairHighlight: '#22d3ee', eyesColor: '#22d3ee',
    fullOutfit: 'none', clothingStyle: 'leather_jacket', outfitColor: '#0f172a', pantsStyle: 'skinny_jeans', pantsColor: '#09090b', shoeStyle: 'combat_boots',
    accessory: 'cybermask', extraAccessory: 'choker', backGear: 'guitar', auraEffect: 'ring', expression: 'confident',
  },
  {
    name: 'Astral Sage', bodyStyle: 'slim', tone: '#8b5cf6', skin: '#e0a982',
    headShape: 'diamond', chinStyle: 'pointed', noseStyle: 'sculpted', eyebrowStyle: 'arched', eyeStyle: 'soft_almond',
    hairStyle: 'long', hairColor: '#94a3b8', eyesColor: '#7c3aed',
    fullOutfit: 'astral_mage', clothingStyle: 'robe', outfitColor: '#312e81', pantsStyle: 'long_skirt', pantsColor: '#1e1b4b', shoeStyle: 'fantasy_boots',
    accessory: 'halo', backGear: 'haloRing', auraEffect: 'orbs', expression: 'chill',
  },
  {
    name: 'Casual Adventurer', bodyStyle: 'classic', tone: '#0ea5e9', skin: '#f0c4a0',
    headShape: 'oval', chinStyle: 'soft', noseStyle: 'button', eyebrowStyle: 'arched', eyeStyle: 'round', faceDetail: 'freckles',
    hairStyle: 'curtains', hairColor: '#8d3e1f', eyesColor: '#0284c7',
    fullOutfit: 'dungarees', clothingStyle: 'dungarees', outfitColor: '#1e3a5f', pantsStyle: 'jeans', pantsColor: '#1e3a5f', shoeStyle: 'high',
    accessory: 'cap', bagAccessory: 'crossbody', backGear: 'backpack', auraEffect: 'sparkles', expression: 'excited',
  },
];

const INITIAL_AVATAR: AvatarConfig = {
  name: 'My Custom Companion',
  tone: '#06b6d4',
  skin: '#f0c4a0',
  bodyStyle: 'classic',
  hairStyle: 'curtains',
  hairColor: '#2b2118',
  hairHighlight: 'none',
  eyesColor: '#0284c7',
  eyeStyle: 'round',
  eyeliner: false,
  blushEnabled: true,
  lipColor: 'auto',
  faceDetail: 'none',
  headShape: 'oval',
  chinStyle: 'soft',
  noseStyle: 'button',
  eyebrowStyle: 'arched',
  clothingStyle: 'hoodie',
  outfitColor: '#1e293b',
  pantsStyle: 'joggers',
  pantsColor: '#0f172a',
  fullOutfit: 'none',
  shoeStyle: 'auto',
  accessory: 'none',
  extraAccessory: 'none',
  handAccessory: 'none',
  bagAccessory: 'none',
  backGear: 'none',
  auraEffect: 'ring',
  expression: 'happy',
  defaultPose: 'Idle',
};

type StudioTab =
  | 'presets'
  | 'body'
  | 'face'
  | 'hair'
  | 'tops'
  | 'bottoms'
  | 'outfits'
  | 'shoes'
  | 'accessories'
  | 'gear'
  | 'aura'
  | 'pose';

const TABS: { id: StudioTab; label: string; icon: React.ComponentType; focus: CameraFocusMode }[] = [
  { id: 'presets', label: 'Presets', icon: FiStar, focus: 'full' },
  { id: 'body', label: 'Body', icon: FiUser, focus: 'full' },
  { id: 'face', label: 'Face', icon: FiEye, focus: 'face' },
  { id: 'hair', label: 'Hair', icon: FiSliders, focus: 'face' },
  { id: 'tops', label: 'Tops', icon: FiShield, focus: 'full' },
  { id: 'bottoms', label: 'Bottoms', icon: FiTag, focus: 'legs' },
  { id: 'outfits', label: 'Outfits', icon: FiLayers, focus: 'full' },
  { id: 'shoes', label: 'Shoes', icon: FiTag, focus: 'legs' },
  { id: 'accessories', label: 'Acc.', icon: FiSmile, focus: 'face' },
  { id: 'gear', label: 'Gear', icon: FiShield, focus: 'back' },
  { id: 'aura', label: 'Aura', icon: FiZap, focus: 'full' },
  { id: 'pose', label: 'Pose', icon: FiPlay, focus: 'full' },
];

const SAVED_OUTFITS_KEY = 'hh_custom_avatar_looks_v3';

/* ─────────────────────────── REUSABLE PICKERS ─────────────────────────── */

function ColorPaletteRow({
  swatches,
  value,
  onChange,
  glowColor,
  size = 34,
}: {
  swatches: { label: string; color: string }[];
  value: string;
  onChange: (color: string) => void;
  glowColor?: string;
  size?: number;
}) {
  const responsiveSize = `clamp(${Math.max(24, size - 8)}px, 6.2vw, ${size}px)`;
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      {swatches.map((sw) => {
        const isSelected = (value || '').toLowerCase() === sw.color.toLowerCase();
        const isAuto = sw.color === 'auto';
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
              background: isAuto ? 'linear-gradient(135deg, #f3d3b8, #d4908e)' : sw.color,
              border: isSelected ? `3px solid ${glowColor || 'var(--brand)'}` : '2px solid rgba(255,255,255,0.22)',
              boxShadow: isSelected ? `0 0 12px ${glowColor || sw.color}` : '0 2px 5px rgba(0,0,0,0.2)',
              cursor: 'pointer',
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: isSelected ? 'scale(1.12)' : 'scale(1)',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
          >
            {isSelected && (
              <FiCheck
                aria-hidden="true"
                style={{
                  color: sw.color.toLowerCase().startsWith('#f') || sw.color === '#e2e8f0' || sw.color === '#cbd5e1' ? '#0f172a' : '#fff',
                  fontSize: 13,
                  filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.65))',
                }}
              />
            )}
          </button>
        );
      })}
      <label
        title="Pick custom color"
        aria-label="Pick custom color"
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
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 900, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.75)' }}>+</span>
        <input
          type="color"
          aria-label="Custom color picker"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#06b6d4'}
          onChange={(e) => onChange(e.target.value)}
          style={{ position: 'absolute', opacity: 0, inset: 0, cursor: 'pointer', width: '100%', height: '100%' }}
        />
      </label>
    </div>
  );
}

function SelectBadge() {
  return (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 5,
        right: 5,
        width: 16,
        height: 16,
        borderRadius: '50%',
        background: 'var(--brand)',
        color: '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 10,
      }}
    >
      <FiCheck />
    </span>
  );
}

/* ─────────────────────────── MAIN STUDIO PAGE ─────────────────────────── */

export default function CustomAvatarStudioPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useUser();
  const { setCurrentUserAvatar } = useRealtime();

  const [avatar, setAvatar] = useState<AvatarConfig>(INITIAL_AVATAR);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(JSON.stringify(INITIAL_AVATAR));
  const [history, setHistory] = useState<AvatarConfig[]>([]);
  const [future, setFuture] = useState<AvatarConfig[]>([]);
  const [savedLooks, setSavedLooks] = useState<AvatarConfig[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(SAVED_OUTFITS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('body');
  const [topFilter, setTopFilter] = useState<string>('All');
  const [bottomFilter, setBottomFilter] = useState<string>('All');
  const [bodyFilter, setBodyFilter] = useState<string>('All');
  const [confirmReset, setConfirmReset] = useState(false);

  const [camFocus, setCamFocus] = useState<{ mode: CameraFocusMode; signal: number }>({
    mode: 'full',
    signal: 0,
  });
  const [motionPose, setMotionPose] = useState<string>('Idle');
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const controlsBodyRef = useRef<HTMLDivElement>(null);

  const isDirty = useMemo(() => JSON.stringify(avatar) !== savedSnapshot, [avatar, savedSnapshot]);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3200);
  }, []);

  // Commit state change onto Undo stack
  const updateAvatar = useCallback(
    (updater: AvatarConfig | ((prev: AvatarConfig) => AvatarConfig)) => {
      setAvatar((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (JSON.stringify(next) === JSON.stringify(prev)) return prev;
        setHistory((h) => [...h.slice(-24), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      const prev = h[h.length - 1];
      setFuture((f) => [avatar, ...f.slice(0, 24)]);
      setAvatar(prev);
      return h.slice(0, -1);
    });
  }, [avatar]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (!f.length) return f;
      const next = f[0];
      setHistory((h) => [...h.slice(-24), avatar]);
      setAvatar(next);
      return f.slice(1);
    });
  }, [avatar]);

  // Keyboard shortcuts for Undo/Redo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const saveCurrentLookLocally = () => {
    const next = [{ ...avatar, name: avatar.name?.trim() || 'Custom Look' }, ...savedLooks.slice(0, 5)];
    setSavedLooks(next);
    try {
      localStorage.setItem(SAVED_OUTFITS_KEY, JSON.stringify(next));
      showToast('Saved look to your Quick Wardrobe!');
    } catch {}
  };

  const deleteSavedLook = (idx: number) => {
    const next = savedLooks.filter((_, i) => i !== idx);
    setSavedLooks(next);
    try {
      localStorage.setItem(SAVED_OUTFITS_KEY, JSON.stringify(next));
    } catch {}
  };

  useEffect(() => {
    controlsBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  const focusCamera = (mode: CameraFocusMode) => {
    setCamFocus((prev) => ({ mode, signal: prev.signal + 1 }));
  };

  // Load user's saved avatar from backend
  useEffect(() => {
    if (!user) return;
    async function loadSavedAvatar() {
      try {
        const res = await fetch('/api/user/avatar');
        const data = await res.json();
        if (res.ok && data.customAvatar) {
          const merged: AvatarConfig = { ...INITIAL_AVATAR, ...data.customAvatar };
          setAvatar(merged);
          setSavedSnapshot(JSON.stringify(merged));
          if (merged.defaultPose) setMotionPose(merged.defaultPose);
        }
      } catch (err) {
        console.warn('Could not load existing custom avatar:', err);
      }
    }
    loadSavedAvatar();
  }, [user]);

  const handleSaveAvatar = async (redirectTarget?: string) => {
    setSaving(true);
    try {
      const payload = { ...avatar, defaultPose: motionPose };
      const res = await fetch('/api/user/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.customAvatar) {
          setCurrentUserAvatar(data.customAvatar as AvatarConfig);
          setSavedSnapshot(JSON.stringify({ ...INITIAL_AVATAR, ...data.customAvatar }));
        } else {
          setSavedSnapshot(JSON.stringify(payload));
        }
        showToast('Avatar saved! Synced across your roadmap & profile.');
        if (redirectTarget) router.push(redirectTarget);
      } else {
        showToast(data.error || 'Failed to save custom avatar', 'err');
      }
    } catch {
      showToast('Network error saving custom avatar.', 'err');
    } finally {
      setSaving(false);
    }
  };

  // Harmonious coordinated Surprise Me
  const handleRandomize = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const palettes = [
      { tone: '#06b6d4', top: '#0f172a', bottom: '#1e3a5f', hair: '#181412' },
      { tone: '#ec4899', top: '#881337', bottom: '#1e1b4b', hair: '#2b2118' },
      { tone: '#14b8a6', top: '#115e59', bottom: '#0f172a', hair: '#573319' },
      { tone: '#f59e0b', top: '#451a03', bottom: '#365314', hair: '#181412' },
      { tone: '#8b5cf6', top: '#312e81', bottom: '#09090b', hair: '#94a3b8' },
      { tone: '#fb7185', top: '#f1f5f9', bottom: '#4c0519', hair: '#8d3e1f' },
    ];
    const pal = pick(palettes);
    const useFull = Math.random() < 0.35;
    const outfit = useFull ? pick(FULL_OUTFIT_LIST) : null;
    const body = pick(BODY_STYLE_LIST);
    const titles = ['Nova', 'Kairo', 'Lyra', 'Astra', 'Orion', 'Zephyr', 'Aria', 'Sol', 'Echo', 'Mira'];
    const roles = ['Hero', 'Muse', 'Runner', 'Sage', 'Scout', 'Icon', 'Dreamer'];

    updateAvatar((prev) => ({
      ...prev,
      name: `${pick(titles)} ${pick(roles)}`,
      bodyStyle: body.id,
      tone: pal.tone,
      skin: pick(SKIN_TONES).color,
      hairStyle: pick(HAIR_STYLES).id,
      hairColor: pal.hair,
      hairHighlight: Math.random() < 0.35 ? pal.tone : 'none',
      eyesColor: pick(EYE_COLORS).color,
      eyeStyle: pick(EYE_STYLES).id,
      headShape: pick(HEAD_SHAPES).id,
      chinStyle: pick(CHIN_STYLES).id,
      noseStyle: pick(NOSE_STYLES).id,
      eyebrowStyle: pick(EYEBROW_STYLES).id,
      expression: pick(EXPRESSIONS).id,
      fullOutfit: outfit ? outfit.id : 'none',
      clothingStyle: outfit ? outfit.top : pick(TOP_STYLES).id,
      pantsStyle: outfit ? outfit.bottom : pick(BOTTOM_STYLES).id,
      outfitColor: outfit ? outfit.defaultTopColor : pal.top,
      pantsColor: outfit ? outfit.defaultBottomColor : pal.bottom,
      shoeStyle: outfit ? outfit.defaultShoe : pick(SHOE_STYLES).id,
      accessory: Math.random() < 0.7 ? pick(ACCESSORIES).id : 'none',
      extraAccessory: Math.random() < 0.45 ? pick(EXTRA_ACCESSORIES).id : 'none',
      handAccessory: Math.random() < 0.4 ? pick(HAND_ACCESSORIES).id : 'none',
      bagAccessory: Math.random() < 0.25 ? pick(BAG_ACCESSORIES).id : 'none',
      backGear: Math.random() < 0.4 ? pick(BACK_GEAR).id : 'none',
      auraEffect: pick(AURA_EFFECTS).id,
    }));
  };

  const resetCategory = () => {
    updateAvatar((prev) => {
      if (activeTab === 'body') return { ...prev, bodyStyle: 'classic', skin: '#f0c4a0' };
      if (activeTab === 'face')
        return {
          ...prev,
          headShape: 'oval', chinStyle: 'soft', noseStyle: 'button', eyebrowStyle: 'arched',
          eyeStyle: 'round', eyesColor: '#0284c7', faceDetail: 'none', lipColor: 'auto',
          eyeliner: false, blushEnabled: true, expression: 'happy',
        };
      if (activeTab === 'hair') return { ...prev, hairStyle: 'curtains', hairColor: '#2b2118', hairHighlight: 'none' };
      if (activeTab === 'tops') return { ...prev, fullOutfit: 'none', clothingStyle: 'hoodie', outfitColor: '#1e293b' };
      if (activeTab === 'bottoms') return { ...prev, fullOutfit: 'none', pantsStyle: 'joggers', pantsColor: '#0f172a' };
      if (activeTab === 'outfits') return { ...prev, fullOutfit: 'none' };
      if (activeTab === 'shoes') return { ...prev, shoeStyle: 'auto' };
      if (activeTab === 'accessories') return { ...prev, accessory: 'none', extraAccessory: 'none', handAccessory: 'none', bagAccessory: 'none' };
      if (activeTab === 'gear') return { ...prev, backGear: 'none' };
      if (activeTab === 'aura') return { ...prev, tone: '#06b6d4', auraEffect: 'ring' };
      return prev;
    });
    if (activeTab === 'pose') setMotionPose('Idle');
  };

  const activeFullOutfit = avatar.fullOutfit && avatar.fullOutfit !== 'none' ? FULL_OUTFITS[avatar.fullOutfit] : null;
  const filteredTops = topFilter === 'All' ? TOP_STYLES : TOP_STYLES.filter((t) => t.group === topFilter);
  const filteredBottoms = bottomFilter === 'All' ? BOTTOM_STYLES : BOTTOM_STYLES.filter((b) => b.group === bottomFilter);
  const filteredBodies = bodyFilter === 'All' ? BODY_STYLE_LIST : BODY_STYLE_LIST.filter((b) => b.group === bodyFilter);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', color: 'var(--ink)' }}>
      <main className="hh-page-main" style={{ maxWidth: 1320 }}>
        {/* Header */}
        <div className="hh-avatar-studio-header">
          <Link href="/goals" className="hh-avatar-studio-back">
            <FiArrowLeft />
            <span>Back to Goals</span>
          </Link>

          <div className="hh-avatar-studio-header-row" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <h1 className="hh-avatar-studio-title">
                3D Avatar <span className="gradient-text">Studio V3</span>
              </h1>
              <p className="hh-avatar-studio-subtitle">
                Sculpted anatomy, expressive faces, expanded wardrobe &amp; live poses.
                {isDirty && (
                  <span style={{ marginLeft: 8, color: '#f59e0b', fontWeight: 700, fontSize: 12 }}>
                    • Unsaved changes
                  </span>
                )}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="hh-avatar-studio-surprise"
                style={{ opacity: history.length ? 1 : 0.45, padding: '8px 10px' }}
              >
                <FiRotateCcw style={{ fontSize: 13 }} />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="hh-avatar-studio-surprise"
                style={{ opacity: future.length ? 1 : 0.45, padding: '8px 10px' }}
              >
                <FiRotateCw style={{ fontSize: 13 }} />
              </button>
              <button
                type="button"
                onClick={handleRandomize}
                className="hh-avatar-studio-surprise"
                style={{ boxShadow: `0 0 18px ${avatar.tone}22` }}
              >
                <FiShuffle style={{ fontSize: 13, color: avatar.tone }} />
                <span>Surprise Me</span>
              </button>
            </div>
          </div>
        </div>

        {/* Toast */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              role="status"
              style={{
                background: toastMsg.type === 'ok' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)',
                border: `1.5px solid ${toastMsg.type === 'ok' ? '#10b981' : '#f43f5e'}`,
                color: toastMsg.type === 'ok' ? '#10b981' : '#f43f5e',
                padding: '11px 16px',
                borderRadius: 14,
                fontWeight: 700,
                fontSize: 'var(--text-body)',
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {toastMsg.type === 'ok' ? <FiCheck /> : <FiInfo />}
              <span>{toastMsg.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Studio Grid */}
        <div className="hh-avatar-studio-grid">
          {/* 3D Preview Stage */}
          <div className="hh-avatar-studio-preview">
            <div className="hh-avatar-studio-stage">
              <Avatar3DCanvas
                config={avatar}
                focusMode={camFocus.mode}
                focusSignal={camFocus.signal}
                externalMotion={motionPose}
                onMotionChange={setMotionPose}
              />
            </div>
          </div>

          {/* 2D Live Pin Preview + Saved Custom Looks */}
          <div className="hh-avatar-studio-extras">
            <div
              className="hh-avatar-studio-badge-card"
              style={{
                border: `1px solid ${avatar.tone}44`,
                boxShadow: `0 0 24px ${avatar.tone}14`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <Avatar config={avatar} size={46} glow />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {avatar.name || 'Unnamed Hero'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 1 }}>
                    2D Roadmap Pin &amp; Leaderboard Preview
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={saveCurrentLookLocally}
                title="Save this outfit look to Quick Wardrobe"
                style={{
                  background: `${avatar.tone}1f`,
                  color: avatar.tone,
                  padding: '6px 11px',
                  borderRadius: 20,
                  fontSize: 11,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  border: `1px solid ${avatar.tone}44`,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <FiBookmark style={{ fontSize: 12 }} />
                <span>Save Look</span>
              </button>
            </div>

            {savedLooks.length > 0 && (
              <div className="hh-avatar-studio-presets-card">
                <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--ink-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  My Saved Looks ({savedLooks.length})
                </div>
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                  {savedLooks.map((look, idx) => (
                    <div
                      key={`${look.name}-${idx}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 8px',
                        borderRadius: 12,
                        border: '1px solid var(--line)',
                        background: 'var(--bg)',
                        flexShrink: 0,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => updateAvatar(look)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ink)', fontSize: 11.5, fontWeight: 700 }}
                      >
                        <Avatar config={look} size={24} />
                        <span>{look.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedLook(idx)}
                        aria-label={`Delete ${look.name}`}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ink-muted)', padding: 2 }}
                      >
                        <FiTrash2 style={{ fontSize: 11 }} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Customization Panel */}
          <div className="hh-avatar-studio-controls">
            {/* Pinned Name + Category Nav */}
            <div className="hh-avatar-studio-controls-top">
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label className="hh-avatar-studio-label">
                    <FiTag style={{ color: avatar.tone }} />
                    <span>Companion Name</span>
                  </label>
                  <input
                    type="text"
                    className="hh-avatar-studio-input"
                    value={avatar.name}
                    maxLength={32}
                    onChange={(e) => setAvatar((a) => ({ ...a, name: e.target.value }))}
                    placeholder="Name your companion..."
                  />
                </div>
                <button
                  type="button"
                  onClick={resetCategory}
                  title={`Reset ${activeTab}`}
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--line)',
                    color: 'var(--ink-muted)',
                    borderRadius: 11,
                    padding: '9px 11px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Reset Tab
                </button>
              </div>

              {/* Scrollable 12-Category Nav Bar */}
              <div
                role="tablist"
                aria-label="Customization categories"
                style={{
                  display: 'flex',
                  gap: 5,
                  overflowX: 'auto',
                  paddingBottom: 4,
                  scrollbarWidth: 'thin',
                }}
              >
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveTab(tab.id);
                        focusCamera(tab.focus);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '7px 11px',
                        borderRadius: 12,
                        border: isActive ? `1.5px solid ${avatar.tone}` : '1px solid var(--line)',
                        background: isActive ? `${avatar.tone}1c` : 'var(--bg)',
                        color: isActive ? avatar.tone : 'var(--ink-muted)',
                        fontSize: 11.5,
                        fontWeight: isActive ? 800 : 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        transition: 'all 0.16s ease',
                      }}
                    >
                      <Icon />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Options Body */}
            <div ref={controlsBodyRef} className="hh-avatar-studio-controls-body">
              {/* ── PRESETS ── */}
              {activeTab === 'presets' && (
                <div>
                  <div className="hh-avatar-studio-section-title">
                    Curated Characters ({PRESETS.length})
                  </div>
                  <div className="hh-avatar-studio-presets-grid">
                    {PRESETS.map((p) => {
                      const isActive = avatar.name === p.name;
                      return (
                        <button
                          key={p.name}
                          type="button"
                          className="hh-avatar-studio-preset-btn"
                          onClick={() => {
                            updateAvatar(p);
                            focusCamera('full');
                          }}
                          style={{
                            position: 'relative',
                            background: isActive ? `${p.tone}1c` : 'var(--bg)',
                            border: `1.5px solid ${isActive ? p.tone : 'var(--line)'}`,
                          }}
                        >
                          {isActive && <SelectBadge />}
                          <Avatar config={p} size={36} glow={isActive} />
                          <div style={{ minWidth: 0, textAlign: 'left' }}>
                            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {p.name}
                            </div>
                            <div style={{ fontSize: 10, fontWeight: 600, color: p.tone, textTransform: 'capitalize' }}>
                              {p.bodyStyle} · {p.fullOutfit && p.fullOutfit !== 'none' ? FULL_OUTFITS[p.fullOutfit]?.label : p.clothingStyle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── DEDICATED BODY SHAPES SECTION ── */}
              {activeTab === 'body' && (
                <div style={{ display: 'grid', gap: 16 }}>
                  <div>
                    <div className="hh-avatar-studio-section-title" style={{ marginBottom: 8 }}>
                      Body Shapes ({BODY_STYLE_LIST.length})
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                      {['All', 'Feminine', 'Masculine', 'Neutral', 'Base'].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setBodyFilter(g)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 20,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: `1px solid ${bodyFilter === g ? avatar.tone : 'var(--line)'}`,
                            background: bodyFilter === g ? `${avatar.tone}1f` : 'var(--bg)',
                            color: bodyFilter === g ? avatar.tone : 'var(--ink-muted)',
                          }}
                        >
                          {g}
                        </button>
                      ))}
                    </div>

                    <div className="hh-avatar-studio-option-grid--cards">
                      {filteredBodies.map((bp) => {
                        const isSelected = (avatar.bodyStyle || 'classic') === bp.id;
                        return (
                          <motion.button
                            key={bp.id}
                            whileTap={{ scale: 0.96 }}
                            type="button"
                            className="hh-avatar-studio-card-btn"
                            aria-pressed={isSelected}
                            onClick={() => {
                              updateAvatar((prev) => ({
                                ...prev,
                                bodyStyle: bp.id,
                              }));
                              focusCamera('full');
                            }}
                            style={{
                              position: 'relative',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 4,
                              padding: '10px 8px',
                              border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                              background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                              color: isSelected ? avatar.tone : 'var(--ink)',
                              transition: 'all 0.2s ease',
                            }}
                          >
                            {isSelected && <SelectBadge />}
                            <BodySilhouetteIcon id={bp.id} color={isSelected ? avatar.tone : 'currentColor'} size={42} />
                            <div className="hh-avatar-studio-card-title">{bp.label}</div>
                            <div className="hh-avatar-studio-card-sub">{bp.sub}</div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Skin Tone</div>
                    <ColorPaletteRow
                      swatches={SKIN_TONES}
                      value={avatar.skin}
                      onChange={(skin) => updateAvatar((a) => ({ ...a, skin }))}
                      glowColor={avatar.tone}
                    />
                  </div>

                  <p style={{ fontSize: 11.5, color: 'var(--ink-muted)', margin: 0, lineHeight: 1.45 }}>
                    Tip: Clothing, hairstyles, and facial features are fully independent of body shapes — mix and match freely!
                  </p>
                </div>
              )}

              {/* ── FACE ── */}
              {activeTab === 'face' && (
                <div style={{ display: 'grid', gap: 16 }}>
                  <div>
                    <div className="hh-avatar-studio-section-title">Face Shape</div>
                    <div className="hh-avatar-studio-option-grid--cards">
                      {HEAD_SHAPES.map((hs) => {
                        const isSelected = (avatar.headShape || 'oval') === hs.id;
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            className="hh-avatar-studio-card-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, headShape: hs.id }))}
                            style={{
                              position: 'relative',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 4,
                              border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                              background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                              color: isSelected ? avatar.tone : 'var(--ink)',
                            }}
                          >
                            {isSelected && <SelectBadge />}
                            <FaceSilhouetteIcon id={hs.id} color={isSelected ? avatar.tone : 'currentColor'} />
                            <div className="hh-avatar-studio-card-title">{hs.label}</div>
                            <div className="hh-avatar-studio-card-sub">{hs.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Expression</div>
                    <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {EXPRESSIONS.map((exp) => {
                        const isSelected = (avatar.expression || 'happy') === exp.id;
                        return (
                          <button
                            key={exp.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, expression: exp.id }))}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {exp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Eye Shape</div>
                    <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {EYE_STYLES.map((e) => {
                        const isSelected = (avatar.eyeStyle || 'round') === e.id;
                        return (
                          <button
                            key={e.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, eyeStyle: e.id }))}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {e.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Eye Color</div>
                    <ColorPaletteRow
                      swatches={EYE_COLORS}
                      value={avatar.eyesColor || '#0284c7'}
                      onChange={(eyesColor) => updateAvatar((a) => ({ ...a, eyesColor }))}
                      glowColor={avatar.tone}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="hh-avatar-studio-option-btn"
                      aria-pressed={Boolean(avatar.eyeliner)}
                      onClick={() => updateAvatar((a) => ({ ...a, eyeliner: !a.eyeliner }))}
                      style={avatar.eyeliner ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                    >
                      {avatar.eyeliner ? '✓ ' : ''}Eyeliner
                    </button>
                    <button
                      type="button"
                      className="hh-avatar-studio-option-btn"
                      aria-pressed={avatar.blushEnabled !== false}
                      onClick={() => updateAvatar((a) => ({ ...a, blushEnabled: a.blushEnabled === false }))}
                      style={avatar.blushEnabled !== false ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                    >
                      {avatar.blushEnabled !== false ? '✓ ' : ''}Cheek Blush
                    </button>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Lip Color</div>
                    <ColorPaletteRow
                      swatches={LIP_COLORS}
                      value={avatar.lipColor || 'auto'}
                      onChange={(lipColor) => updateAvatar((a) => ({ ...a, lipColor }))}
                      glowColor={avatar.tone}
                    />
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Nose Shape</div>
                    <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {NOSE_STYLES.map((ns) => {
                        const isSelected = (avatar.noseStyle || 'button') === ns.id;
                        return (
                          <button
                            key={ns.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, noseStyle: ns.id }))}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {ns.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Chin &amp; Jawline</div>
                    <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {CHIN_STYLES.map((cs) => {
                        const isSelected = (avatar.chinStyle || 'soft') === cs.id;
                        return (
                          <button
                            key={cs.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, chinStyle: cs.id }))}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {cs.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Eyebrows</div>
                    <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {EYEBROW_STYLES.map((eb) => {
                        const isSelected = (avatar.eyebrowStyle || 'arched') === eb.id;
                        return (
                          <button
                            key={eb.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, eyebrowStyle: eb.id }))}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {eb.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="hh-avatar-studio-section-title">Freckles &amp; Facial Hair</div>
                    <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {FACE_DETAILS.map((fd) => {
                        const isSelected = (avatar.faceDetail || 'none') === fd.id;
                        return (
                          <button
                            key={fd.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, faceDetail: fd.id }))}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {fd.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ── HAIR ── */}
              {activeTab === 'hair' && (
                <div style={{ display: 'grid', gap: 16 }}>
                  <div>
                    <div className="hh-avatar-studio-section-title">Hairstyles ({HAIR_STYLES.length})</div>
                    <div className="hh-avatar-studio-option-grid--cards">
                      {HAIR_STYLES.map((hs) => {
                        const isSelected = avatar.hairStyle === hs.id;
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            className="hh-avatar-studio-card-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, hairStyle: hs.id }))}
                            style={{
                              position: 'relative',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 4,
                              border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                              background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                              color: isSelected ? avatar.tone : 'var(--ink)',
                            }}
                          >
                            {isSelected && <SelectBadge />}
                            <GarmentThumbIcon category="hair" id={hs.id} accent={avatar.hairColor} />
                            <div className="hh-avatar-studio-card-title">{hs.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {avatar.hairStyle !== 'bald' && (
                    <>
                      <div>
                        <div className="hh-avatar-studio-section-title">Hair Color</div>
                        <ColorPaletteRow
                          swatches={HAIR_COLORS}
                          value={avatar.hairColor}
                          onChange={(hairColor) => updateAvatar((a) => ({ ...a, hairColor }))}
                          glowColor={avatar.tone}
                        />
                      </div>
                      <div>
                        <div className="hh-avatar-studio-section-title">
                          Highlights
                          <button
                            type="button"
                            onClick={() => updateAvatar((a) => ({ ...a, hairHighlight: 'none' }))}
                            style={{ marginLeft: 10, fontSize: 10.5, background: 'transparent', border: '1px solid var(--line)', color: 'var(--ink-muted)', borderRadius: 10, padding: '2px 8px', cursor: 'pointer' }}
                          >
                            Clear
                          </button>
                        </div>
                        <ColorPaletteRow
                          swatches={HAIR_COLORS}
                          value={avatar.hairHighlight || 'none'}
                          onChange={(hairHighlight) => updateAvatar((a) => ({ ...a, hairHighlight }))}
                          glowColor={avatar.tone}
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* ── TOPS ── */}
              {activeTab === 'tops' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  {activeFullOutfit && (
                    <div style={{ background: `${avatar.tone}1a`, border: `1px solid ${avatar.tone}55`, borderRadius: 12, padding: '8px 12px', fontSize: 11.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span>Full outfit <strong>{activeFullOutfit.label}</strong> is active.</span>
                      <button
                        type="button"
                        onClick={() => updateAvatar((a) => ({ ...a, fullOutfit: 'none' }))}
                        style={{ background: avatar.tone, color: '#fff', border: 'none', borderRadius: 8, padding: '4px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Switch to Mix
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['All', 'Casual', 'Cozy', 'Chic', 'Jackets', 'Ethnic', 'Sport', 'Formal', 'Sci-Fi', 'Fantasy'].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setTopFilter(g)}
                        style={{
                          padding: '4px 9px', borderRadius: 18, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                          border: `1px solid ${topFilter === g ? avatar.tone : 'var(--line)'}`,
                          background: topFilter === g ? `${avatar.tone}1f` : 'var(--bg)',
                          color: topFilter === g ? avatar.tone : 'var(--ink-muted)',
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {filteredTops.map((os) => {
                      const isSelected = !activeFullOutfit && (avatar.clothingStyle || 'hoodie') === os.id;
                      return (
                        <button
                          key={os.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          aria-pressed={isSelected}
                          onClick={() => updateAvatar((a) => ({ ...a, fullOutfit: 'none', clothingStyle: os.id }))}
                          style={{
                            position: 'relative',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          {isSelected && <SelectBadge />}
                          <GarmentThumbIcon category="top" id={os.id} accent={avatar.tone} />
                          <div className="hh-avatar-studio-card-title">{os.label}</div>
                          <div className="hh-avatar-studio-card-sub">{os.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div>
                    <div className="hh-avatar-studio-section-title">Top Color</div>
                    <ColorPaletteRow
                      swatches={OUTFIT_COLORS}
                      value={avatar.outfitColor || '#1e293b'}
                      onChange={(outfitColor) => updateAvatar((a) => ({ ...a, outfitColor }))}
                      glowColor={avatar.tone}
                    />
                  </div>
                </div>
              )}

              {/* ── BOTTOMS (renamed from Pants) ── */}
              {activeTab === 'bottoms' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  {activeFullOutfit && (
                    <div style={{ background: `${avatar.tone}1a`, border: `1px solid ${avatar.tone}55`, borderRadius: 12, padding: '8px 12px', fontSize: 11.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span>Full outfit <strong>{activeFullOutfit.label}</strong> is active.</span>
                      <button
                        type="button"
                        onClick={() => updateAvatar((a) => ({ ...a, fullOutfit: 'none' }))}
                        style={{ background: avatar.tone, color: '#fff', border: 'none', borderRadius: 8, padding: '4px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Switch to Mix
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['All', 'Jeans', 'Street', 'Skirts', 'Chic', 'Sport', 'Sci-Fi'].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setBottomFilter(g)}
                        style={{
                          padding: '4px 9px', borderRadius: 18, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                          border: `1px solid ${bottomFilter === g ? avatar.tone : 'var(--line)'}`,
                          background: bottomFilter === g ? `${avatar.tone}1f` : 'var(--bg)',
                          color: bottomFilter === g ? avatar.tone : 'var(--ink-muted)',
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {filteredBottoms.map((ps) => {
                      const isSelected = !activeFullOutfit && (avatar.pantsStyle || 'joggers') === ps.id;
                      return (
                        <button
                          key={ps.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          aria-pressed={isSelected}
                          onClick={() => {
                            updateAvatar((a) => ({ ...a, fullOutfit: 'none', pantsStyle: ps.id }));
                            focusCamera('legs');
                          }}
                          style={{
                            position: 'relative',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          {isSelected && <SelectBadge />}
                          <GarmentThumbIcon category="bottom" id={ps.id} accent={avatar.tone} />
                          <div className="hh-avatar-studio-card-title">{ps.label}</div>
                          <div className="hh-avatar-studio-card-sub">{ps.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div>
                    <div className="hh-avatar-studio-section-title">Bottoms Color</div>
                    <ColorPaletteRow
                      swatches={PANTS_COLORS}
                      value={avatar.pantsColor || '#0f172a'}
                      onChange={(pantsColor) => updateAvatar((a) => ({ ...a, pantsColor }))}
                      glowColor={avatar.tone}
                    />
                  </div>
                </div>
              )}

              {/* ── FULL OUTFITS ── */}
              {activeTab === 'outfits' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  <div className="hh-avatar-studio-section-title">
                    Full Outfits ({FULL_OUTFIT_LIST.length})
                  </div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    <button
                      type="button"
                      className="hh-avatar-studio-card-btn"
                      aria-pressed={!activeFullOutfit}
                      onClick={() => updateAvatar((a) => ({ ...a, fullOutfit: 'none' }))}
                      style={{
                        position: 'relative',
                        border: `1.5px solid ${!activeFullOutfit ? avatar.tone : 'var(--line)'}`,
                        background: !activeFullOutfit ? `${avatar.tone}1c` : 'var(--bg)',
                        color: !activeFullOutfit ? avatar.tone : 'var(--ink)',
                      }}
                    >
                      {!activeFullOutfit && <SelectBadge />}
                      <div className="hh-avatar-studio-card-title">Custom Mix</div>
                      <div className="hh-avatar-studio-card-sub">Use Top + Bottoms</div>
                    </button>
                    {FULL_OUTFIT_LIST.map((fo) => {
                      const isSelected = avatar.fullOutfit === fo.id;
                      return (
                        <button
                          key={fo.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          aria-pressed={isSelected}
                          onClick={() => {
                            updateAvatar((a) => ({
                              ...a,
                              fullOutfit: fo.id,
                              clothingStyle: fo.top,
                              pantsStyle: fo.bottom,
                              outfitColor: fo.defaultTopColor,
                              pantsColor: fo.defaultBottomColor,
                              shoeStyle: fo.defaultShoe,
                            }));
                            focusCamera('full');
                          }}
                          style={{
                            position: 'relative',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          {isSelected && <SelectBadge />}
                          <GarmentThumbIcon category="outfit" id={fo.id} accent={fo.defaultTopColor} />
                          <div className="hh-avatar-studio-card-title">{fo.label}</div>
                          <div className="hh-avatar-studio-card-sub">{fo.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── SHOES ── */}
              {activeTab === 'shoes' && (
                <div>
                  <div className="hh-avatar-studio-section-title">Footwear ({SHOE_STYLES.length})</div>
                  <div className="hh-avatar-studio-option-grid--cards">
                    {SHOE_STYLES.map((sh) => {
                      const isSelected = (avatar.shoeStyle || 'auto') === sh.id;
                      return (
                        <button
                          key={sh.id}
                          type="button"
                          className="hh-avatar-studio-card-btn"
                          aria-pressed={isSelected}
                          onClick={() => {
                            updateAvatar((a) => ({ ...a, shoeStyle: sh.id }));
                            focusCamera('legs');
                          }}
                          style={{
                            position: 'relative',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
                            border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                          }}
                        >
                          {isSelected && <SelectBadge />}
                          <GarmentThumbIcon category="shoe" id={sh.id} accent={avatar.tone} />
                          <div className="hh-avatar-studio-card-title">{sh.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── ACCESSORIES ── */}
              {activeTab === 'accessories' && (
                <div style={{ display: 'grid', gap: 16 }}>
                  <div>
                    <div className="hh-avatar-studio-section-title">Headwear, Eyewear &amp; Earrings ({ACCESSORIES.length})</div>
                    <div className="hh-avatar-studio-option-grid">
                      {ACCESSORIES.map((acc) => {
                        const isSelected = (avatar.accessory || 'none') === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => {
                              updateAvatar((a) => ({ ...a, accessory: acc.id }));
                              focusCamera('face');
                            }}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {isSelected ? '✓ ' : ''}{acc.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="hh-avatar-studio-section-title">Necklaces &amp; Scarves</div>
                    <div className="hh-avatar-studio-option-grid">
                      {EXTRA_ACCESSORIES.map((ex) => {
                        const isSelected = (avatar.extraAccessory || 'none') === ex.id;
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => {
                              updateAvatar((a) => ({ ...a, extraAccessory: ex.id }));
                              focusCamera('full');
                            }}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {isSelected ? '✓ ' : ''}{ex.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="hh-avatar-studio-section-title">Watches &amp; Bracelets</div>
                    <div className="hh-avatar-studio-option-grid">
                      {HAND_ACCESSORIES.map((ha) => {
                        const isSelected = (avatar.handAccessory || 'none') === ha.id;
                        return (
                          <button
                            key={ha.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => {
                              updateAvatar((a) => ({ ...a, handAccessory: ha.id }));
                              focusCamera('full');
                            }}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {isSelected ? '✓ ' : ''}{ha.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="hh-avatar-studio-section-title">Bags &amp; Crossbody</div>
                    <div className="hh-avatar-studio-option-grid">
                      {BAG_ACCESSORIES.map((bg) => {
                        const isSelected = (avatar.bagAccessory || 'none') === bg.id;
                        return (
                          <button
                            key={bg.id}
                            type="button"
                            className="hh-avatar-studio-option-btn"
                            aria-pressed={isSelected}
                            onClick={() => {
                              updateAvatar((a) => ({ ...a, bagAccessory: bg.id }));
                              focusCamera('full');
                            }}
                            style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                          >
                            {isSelected ? '✓ ' : ''}{bg.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ── GEAR ── */}
              {activeTab === 'gear' && (
                <div>
                  <div className="hh-avatar-studio-section-title">Back Gear ({BACK_GEAR.length})</div>
                  <div className="hh-avatar-studio-option-grid">
                    {BACK_GEAR.map((bg) => {
                      const isSelected = (avatar.backGear || 'none') === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          aria-pressed={isSelected}
                          onClick={() => {
                            updateAvatar((a) => ({ ...a, backGear: bg.id }));
                            focusCamera(['none', 'star', 'hoverdrone'].includes(bg.id) ? 'full' : 'back');
                          }}
                          style={isSelected ? { borderColor: avatar.tone, background: `${avatar.tone}1c`, color: avatar.tone, fontWeight: 800 } : undefined}
                        >
                          {isSelected ? '✓ ' : ''}{bg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── AURA ── */}
              {activeTab === 'aura' && (
                <div style={{ display: 'grid', gap: 16 }}>
                  <div>
                    <div className="hh-avatar-studio-section-title">Energy Accent &amp; Glow Color</div>
                    <ColorPaletteRow
                      swatches={AURA_TONES}
                      value={avatar.tone}
                      onChange={(tone) => updateAvatar((a) => ({ ...a, tone }))}
                      glowColor={avatar.tone}
                      size={38}
                    />
                  </div>
                  <div>
                    <div className="hh-avatar-studio-section-title">3D Aura Effect</div>
                    <div className="hh-avatar-studio-option-grid--cards">
                      {AURA_EFFECTS.map((fx) => {
                        const isSelected = (avatar.auraEffect || 'ring') === fx.id;
                        return (
                          <button
                            key={fx.id}
                            type="button"
                            className="hh-avatar-studio-card-btn"
                            aria-pressed={isSelected}
                            onClick={() => updateAvatar((a) => ({ ...a, auraEffect: fx.id }))}
                            style={{
                              position: 'relative',
                              border: `1.5px solid ${isSelected ? avatar.tone : 'var(--line)'}`,
                              background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                              color: isSelected ? avatar.tone : 'var(--ink)',
                            }}
                          >
                            {isSelected && <SelectBadge />}
                            <div className="hh-avatar-studio-card-title">{fx.label}</div>
                            <div className="hh-avatar-studio-card-sub">{fx.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ── POSE & ANIMATION ── */}
              {activeTab === 'pose' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  <div className="hh-avatar-studio-section-title">Animation &amp; Pose Preview</div>
                  <div className="hh-avatar-studio-option-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                    {ANIMATION_PRESETS.map((pose) => {
                      const isSelected = motionPose === pose;
                      return (
                        <button
                          key={pose}
                          type="button"
                          className="hh-avatar-studio-option-btn"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setMotionPose(pose);
                            updateAvatar((a) => ({ ...a, defaultPose: pose }));
                          }}
                          style={{
                            padding: '11px 12px',
                            borderColor: isSelected ? avatar.tone : 'var(--line)',
                            background: isSelected ? `${avatar.tone}1c` : 'var(--bg)',
                            color: isSelected ? avatar.tone : 'var(--ink)',
                            fontWeight: isSelected ? 800 : 600,
                          }}
                        >
                          {isSelected ? '▶ ' : ''}{pose}
                        </button>
                      );
                    })}
                  </div>
                  <p style={{ fontSize: 11.5, color: 'var(--ink-muted)', margin: 0 }}>
                    Tip: Double-click the 3D viewport anytime for a celebratory spin jump!
                  </p>
                </div>
              )}
            </div>

            {/* Pinned Save Footer */}
            <div className="hh-avatar-studio-controls-footer">
              {!authLoading && !user ? (
                <>
                  <a
                    href="/auth/login?returnTo=%2Favatar"
                    className="hh-avatar-studio-save-primary"
                    style={{ boxShadow: `0 6px 22px ${avatar.tone}44` }}
                  >
                    <FiLogIn style={{ fontSize: 16 }} />
                    <span>Sign In to Save Your Avatar</span>
                  </a>
                  <p style={{ fontSize: 11, color: 'var(--ink-muted)', textAlign: 'center', margin: 0 }}>
                    Preview freely — sign in to save your companion &amp; use it on goals.
                  </p>
                </>
              ) : (
                <>
                  <motion.button
                    whileHover={{ scale: 1.012 }}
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
                    <FiCheck style={{ fontSize: 16 }} />
                    <span>{saving ? 'Saving Companion...' : isDirty ? 'Save Active Companion' : 'Saved ✓'}</span>
                  </motion.button>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <motion.button
                      whileHover={{ scale: 1.012 }}
                      whileTap={{ scale: 0.985 }}
                      type="button"
                      className="hh-avatar-studio-save-secondary"
                      onClick={() => handleSaveAvatar('/goals/new')}
                      disabled={saving || authLoading}
                      style={{ flex: 1, cursor: saving || authLoading ? 'not-allowed' : 'pointer' }}
                    >
                      <FiPlusCircle style={{ fontSize: 14, color: avatar.tone }} />
                      <span>Save &amp; Create Goal</span>
                    </motion.button>

                    {confirmReset ? (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          onClick={() => {
                            updateAvatar(INITIAL_AVATAR);
                            setConfirmReset(false);
                            showToast('Avatar reset to default.');
                          }}
                          style={{ background: '#e11d48', color: '#fff', border: 'none', borderRadius: 11, padding: '0 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          style={{ background: 'var(--bg)', color: 'var(--ink-muted)', border: '1px solid var(--line)', borderRadius: 11, padding: '0 8px', fontSize: 11, cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        title="Reset entire avatar"
                        style={{ background: 'var(--bg)', color: 'var(--ink-muted)', border: '1px solid var(--line)', borderRadius: 12, padding: '0 11px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Reset All
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
