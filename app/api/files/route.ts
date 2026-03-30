import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/app/lib/supabase-server';
import { createClient } from '@supabase/supabase-js';
import { getExpiryDate, getStoragePath, MAX_STORED_FILES } from '@/app/lib/storage';
import { Tier } from '@/app/lib/tiers';

export const dynamic = 'force-dynamic';

// Save an optimized file to storage
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const metadataStr = formData.get('metadata') as string | null;

  if (!file || !metadataStr) {
    return NextResponse.json({ error: 'Missing file or metadata' }, { status: 400 });
  }

  const metadata = JSON.parse(metadataStr);
  const tier: Tier = (user.user_metadata?.tier as Tier) || 'free';

  // Check file count limit
  const serviceClient = createServiceClient();
  const { count } = await serviceClient
    .from('optimizer_files')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .is('deleted_at', null);

  if (count !== null && count >= MAX_STORED_FILES[tier]) {
    return NextResponse.json(
      { error: `Storage limit reached (${MAX_STORED_FILES[tier]} files). Delete old files or upgrade.` },
      { status: 429 }
    );
  }

  // Upload to Supabase Storage
  const storagePath = getStoragePath(user.id, file.name);
  const buffer = await file.arrayBuffer();

  const { error: uploadError } = await serviceClient.storage
    .from('optimizer-files')
    .upload(storagePath, buffer, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });
  }

  // Create database record
  const { data: record, error: dbError } = await serviceClient
    .from('optimizer_files')
    .insert({
      user_id: user.id,
      file_name: metadata.fileName,
      file_type: metadata.fileType,
      original_size_bytes: metadata.originalSize,
      optimized_size_bytes: metadata.optimizedSize,
      status: 'optimized',
      tier,
      analysis_data: metadata.analysisData || null,
      optimization_data: metadata.optimizationData || null,
      storage_path: storagePath,
      expires_at: getExpiryDate(tier),
    })
    .select()
    .single();

  if (dbError) {
    // Clean up uploaded file on db failure
    await serviceClient.storage.from('optimizer-files').remove([storagePath]);
    return NextResponse.json({ error: `Save failed: ${dbError.message}` }, { status: 500 });
  }

  return NextResponse.json({ file: record });
}

// Get user's files
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

  const { data: files, error } = await supabase
    .from('optimizer_files')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ files });
}

// Delete a file
export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { fileId } = await req.json();
  if (!fileId) {
    return NextResponse.json({ error: 'Missing fileId' }, { status: 400 });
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

  // Get file record (RLS ensures ownership)
  const { data: file } = await supabase
    .from('optimizer_files')
    .select('storage_path')
    .eq('id', fileId)
    .single();

  if (!file) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  const serviceClient = createServiceClient();

  // Delete from storage
  if (file.storage_path) {
    await serviceClient.storage.from('optimizer-files').remove([file.storage_path]);
  }

  // Mark as deleted
  await serviceClient
    .from('optimizer_files')
    .update({ deleted_at: new Date().toISOString(), status: 'deleted', storage_path: null })
    .eq('id', fileId);

  return NextResponse.json({ ok: true });
}
