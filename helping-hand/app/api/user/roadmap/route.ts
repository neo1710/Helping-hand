import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getOrCreateCurrentUser } from '@/lib/userHelper';
import { DEFAULT_ROADMAP_CONFIG, sanitizeRoadmapConfig } from '@/lib/roadmapThemes';

export async function GET() {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const roadmapTheme = currentUser.roadmapTheme
      ? sanitizeRoadmapConfig(currentUser.roadmapTheme)
      : { ...DEFAULT_ROADMAP_CONFIG };

    return NextResponse.json({ roadmapTheme });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch roadmap theme';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const currentUser = await getOrCreateCurrentUser();
    const body = await req.json();
    const clean = sanitizeRoadmapConfig(body);

    currentUser.roadmapTheme = clean;
    await currentUser.save();

    return NextResponse.json({
      message: 'Roadmap theme saved!',
      roadmapTheme: currentUser.roadmapTheme,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save roadmap theme';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
