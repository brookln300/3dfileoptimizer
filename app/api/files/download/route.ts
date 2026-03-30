import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/app/lib/supabase-server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const fileId = req.nextUrl.searchParams.get('id');
  if (!fileId) {
    return NextResponse.json({ error: 'Missing file ID' }, { status: 400 });
  }

  const token = authHeader.slice(7);
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get file record (RLS ensures user owns it)
  const { data: file, error: dbError } = await supabase
    .from('optimizer_files')
    .select('*')
    .eq('id', fileId)
    .single();

  if (dbError || !file) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  if (file.status === 'expired' || file.deleted_at) {
    return NextResponse.json({ error: 'File has expired and been deleted' }, { status: 410 });
  }

  if (new Date(file.expires_at) < new Date()) {
    return NextResponse.json({ error: 'File has expired' }, { status: 410 });
  }

  // Generate signed download URL (valid 5 minutes)
  const serviceClient = createServiceClient();
  const { data: signedUrl, error: signError } = await serviceClient.storage
    .from('optimizer-files')
    .createSignedUrl(file.storage_path, 300);

  if (signError || !signedUrl) {
    return NextResponse.json({ error: 'Could not generate download link' }, { status: 500 });
  }

  // Increment download count
  await serviceClient
    .from('optimizer_files')
    .update({ download_count: (file.download_count || 0) + 1, updated_at: new Date().toISOString() })
    .eq('id', fileId);

  return NextResponse.json({ url: signedUrl.signedUrl, fileName: file.file_name });
}
