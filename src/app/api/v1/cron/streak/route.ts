import { timingSafeEqual } from 'node:crypto';

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { settleDueStreaks } from '@/server/services/streak';
import { asyncHandler, successResponse } from '@/server';

// One run walks every user whose day just ended, so give it room beyond the default limit.
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// GET /api/v1/cron/streak — called hourly by Vercel Cron (see vercel.json).
export const GET = asyncHandler(async (req: NextRequest) => {
  if (!isAuthorized(req)) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }
  await connectDB();
  return successResponse(await settleDueStreaks());
});
