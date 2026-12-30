import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getOrCreateCurrentUser, handleApiAuthError } from '@/lib/userHelper';

// GET: Retrieve the logged-in user's custom avatar
export async function GET() {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();

    // Default configuration if the user hasn't customized one yet
    const defaultAvatar = {
      name: 'Hero Companion',
      tone: '#06b6d4',
      skin: '#f0c4a0',
      bodyStyle: 'classic',
      eyeStyle: 'round',
      faceDetail: 'none',
      hairHighlight: 'none',
      shoeStyle: 'auto',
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
    };

    return NextResponse.json({
      customAvatar: currentUser.customAvatar || defaultAvatar,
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
      hairHighlight = 'none',
      shoeStyle = 'auto',
      hairStyle = 'short',
      hairColor = '#2b2118',
      eyesColor = '#1a1a2e',
      headShape = 'round',
      chinStyle = 'soft',
      noseStyle = 'button',
      eyebrowStyle = 'arched',
      clothingStyle = 'hoodie',
      outfitColor = '#1e293b',
      pantsStyle = 'joggers',
      pantsColor = '#0f172a',
      accessory = 'none',
      backGear = 'none',
      auraEffect = 'ring',
      expression = 'happy',
    } = body;

    currentUser.customAvatar = {
      name: String(name).slice(0, 40).trim() || 'Hero Companion',
      tone: String(tone).slice(0, 30),
      skin: String(skin).slice(0, 30),
      bodyStyle: ['male', 'female'].includes(bodyStyle) ? bodyStyle : 'classic',
      eyeStyle: ['almond', 'lash'].includes(eyeStyle) ? eyeStyle : 'round',
      faceDetail: ['freckles', 'stubble', 'beard', 'moustache'].includes(faceDetail) ? faceDetail : 'none',
      hairHighlight: typeof hairHighlight === 'string' && /^#[0-9a-f]{6}$/i.test(hairHighlight) ? hairHighlight : 'none',
      shoeStyle: ['runner', 'high', 'boots'].includes(shoeStyle) ? shoeStyle : 'auto',
      hairStyle: String(hairStyle).slice(0, 30),
      hairColor: String(hairColor).slice(0, 30),
      eyesColor: String(eyesColor).slice(0, 30),
      headShape: String(headShape).slice(0, 30),
      chinStyle: String(chinStyle).slice(0, 30),
      noseStyle: String(noseStyle).slice(0, 30),
      eyebrowStyle: String(eyebrowStyle).slice(0, 30),
      clothingStyle: String(clothingStyle).slice(0, 30),
      outfitColor: String(outfitColor).slice(0, 30),
      pantsStyle: String(pantsStyle).slice(0, 30),
      pantsColor: String(pantsColor).slice(0, 30),
      accessory: String(accessory).slice(0, 30),
      backGear: String(backGear).slice(0, 30),
      auraEffect: String(auraEffect).slice(0, 30),
      expression: String(expression).slice(0, 30),
    };

    await currentUser.save();

    return NextResponse.json({
      message: 'Custom avatar saved successfully!',
      customAvatar: currentUser.customAvatar,
    });
  } catch (err: unknown) {
    console.error('POST /api/user/avatar error:', err);
    return handleApiAuthError(err, 'Failed to save avatar');
  }
}

