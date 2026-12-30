import { isDeepStrictEqual } from 'node:util';
import { poses, migrateAvatar } from '@/lib/avatarConfig';
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';

const VALID_BODY_STYLES = [
  'classic', 'male', 'female', 'slim', 'athletic', 'broad', 'tapered', 'curvy', 'petite', 'fuller', 'tall','neutral',
];
const VALID_EYE_STYLES = ['round', 'almond', 'lash', 'soft_almond', 'sharp'];
const VALID_FACE_DETAILS = ['none', 'freckles', 'stubble', 'beard', 'moustache'];
const VALID_SHOES = [
  'auto', 'sneakers', 'runner', 'high', 'boots', 'ankle_boots', 'combat_boots', 'flats', 'platforms', 'formal', 'fantasy_boots', 'sandals','heels',
];
const VALID_POSES: readonly string[] = poses;

const DEFAULT_AVATAR = {
  name: 'Hero Companion',
  tone: '#06b6d4',
  skin: '#f0c4a0',
  bodyStyle: 'classic',
  eyeStyle: 'round',
  faceDetail: 'none',
  lipColor: 'auto',
  eyeliner: false,
  blushEnabled: true,
  hairHighlight: 'none',
  shoeStyle: 'auto',
  hairStyle: 'short',
  hairColor: '#2b2118',
  eyesColor: '#1a1a2e',
  headShape: 'oval',
  chinStyle: 'soft',
  noseStyle: 'button',
  eyebrowStyle: 'arched',
  clothingStyle: 'hoodie',
  outfitColor: '#1e293b',
  pantsStyle: 'joggers',
  pantsColor: '#0f172a',
  fullOutfit: 'none',
  accessory: 'none',
  extraAccessory: 'none',
  handAccessory: 'none',
  bagAccessory: 'none',
  backGear: 'none',
  auraEffect: 'ring',
  expression: 'happy',
  defaultPose: 'Idle',
};

const safeHexOrNone = (v: unknown, fallback = 'none') =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;

// GET: Retrieve the logged-in user's custom avatar
export async function GET() {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();

    return NextResponse.json({
      customAvatar: migrateAvatar({ ...DEFAULT_AVATAR, ...currentUser.toObject().customAvatar }),
      hasCustomAvatar: Boolean(currentUser.customAvatar?.name),
    });
  } catch (err: unknown) {
    console.error('GET /api/user/avatar error:', err);
    return handleApiAuthError(err, 'Failed to fetch avatar');
  }
}

// POST/PUT: Save or update the custom avatar configuration
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();

    const {
      name = 'Hero Companion',
      tone = '#06b6d4',
      skin = '#f0c4a0',
      bodyStyle = 'classic',
      eyeStyle = 'round',
      faceDetail = 'none',
      lipColor = 'auto',
      eyeliner = false,
      blushEnabled = true,
      hairHighlight = 'none',
      shoeStyle = 'auto',
      hairStyle = 'short',
      hairColor = '#2b2118',
      eyesColor = '#1a1a2e',
      headShape = 'oval',
      chinStyle = 'soft',
      noseStyle = 'button',
      eyebrowStyle = 'arched',
      clothingStyle = 'hoodie',
      outfitColor = '#1e293b',
      pantsStyle = 'joggers',
      pantsColor = '#0f172a',
      fullOutfit = 'none',
      accessory = 'none',
      extraAccessory = 'none',
      handAccessory = 'none',
      bagAccessory = 'none',
      backGear = 'none',
      auraEffect = 'ring',
      expression = 'happy',
      defaultPose = 'Idle',
    } = body;

    const avatar = {
      ...migrateAvatar({ sculpt: body.sculpt }),
      name: String(name).slice(0, 40).trim() || 'Hero Companion',
      tone: safeHexOrNone(tone, '#06b6d4'),
      skin: safeHexOrNone(skin, '#f0c4a0'),
      bodyStyle: VALID_BODY_STYLES.includes(bodyStyle) ? bodyStyle : 'classic',
      eyeStyle: VALID_EYE_STYLES.includes(eyeStyle) ? eyeStyle : 'round',
      faceDetail: VALID_FACE_DETAILS.includes(faceDetail) ? faceDetail : 'none',
      lipColor: lipColor === 'auto' ? 'auto' : safeHexOrNone(lipColor, 'auto'),
      eyeliner: Boolean(eyeliner),
      blushEnabled: blushEnabled !== false,
      hairHighlight: safeHexOrNone(hairHighlight, 'none'),
      shoeStyle: VALID_SHOES.includes(shoeStyle) ? shoeStyle : 'auto',
      hairStyle: String(hairStyle).slice(0, 30),
      hairColor: safeHexOrNone(hairColor, '#2b2118'),
      eyesColor: safeHexOrNone(eyesColor, '#1a1a2e'),
      headShape: String(headShape).slice(0, 30),
      chinStyle: String(chinStyle).slice(0, 30),
      noseStyle: String(noseStyle).slice(0, 30),
      eyebrowStyle: String(eyebrowStyle).slice(0, 30),
      clothingStyle: String(clothingStyle).slice(0, 30),
      outfitColor: safeHexOrNone(outfitColor, '#1e293b'),
      pantsStyle: String(pantsStyle).slice(0, 30),
      pantsColor: safeHexOrNone(pantsColor, '#0f172a'),
      fullOutfit: String(fullOutfit).slice(0, 30) || 'none',
      accessory: String(accessory).slice(0, 30),
      extraAccessory: String(extraAccessory).slice(0, 30) || 'none',
      handAccessory: String(handAccessory).slice(0, 30) || 'none',
      bagAccessory: String(bagAccessory).slice(0, 30) || 'none',
      backGear: String(backGear).slice(0, 30),
      auraEffect: String(auraEffect).slice(0, 30),
      expression: String(expression).slice(0, 30),
      defaultPose: VALID_POSES.includes(defaultPose) ? defaultPose : 'Idle',
    };

    currentUser.customAvatar = avatar;
    // Check the plain, schema-cast data before replacing the saved look.
    // Mongoose can omit an empty sculpt object when all dials are neutral.
    const stored = currentUser.toObject().customAvatar;
    if (!stored || !isDeepStrictEqual(migrateAvatar(stored), avatar)) {
      throw new Error('Could not preserve all avatar settings.');
    }
    await currentUser.save();

    return NextResponse.json({
      message: 'Custom avatar saved successfully!',
      customAvatar: avatar,
    });
  } catch (err: unknown) {
    console.error('POST /api/user/avatar error:', err);
    return handleApiAuthError(err, 'Failed to save avatar');
  }
}

