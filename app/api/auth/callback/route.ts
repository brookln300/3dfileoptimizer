import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get('code');

  if (code) {
    // Exchange the code for a session on the server side
    // The client will pick up the session automatically
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
