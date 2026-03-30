import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Placeholder for future server-side AI analysis
// Currently all analysis happens client-side
// This endpoint will be used when AI features are added
export async function POST(req: NextRequest) {
  return NextResponse.json({
    status: 'ok',
    message: 'AI analysis coming soon. Currently all analysis runs client-side.',
  });
}
