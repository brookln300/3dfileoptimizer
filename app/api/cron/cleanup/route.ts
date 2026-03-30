import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/app/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  // Verify cron secret (prevent public access)
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();
  const now = new Date().toISOString();
  let filesDeleted = 0;
  let storageFreed = 0;

  // Find expired files that haven't been cleaned up yet
  const { data: expiredFiles, error } = await supabase
    .from('optimizer_files')
    .select('id, storage_path, optimized_size_bytes, original_size_bytes')
    .lt('expires_at', now)
    .is('deleted_at', null)
    .not('storage_path', 'is', null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (expiredFiles && expiredFiles.length > 0) {
    // Delete files from storage in batches
    const paths = expiredFiles.map(f => f.storage_path).filter(Boolean) as string[];

    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from('optimizer-files')
        .remove(paths);

      if (storageError) {
        console.error('Storage cleanup error:', storageError);
      }
    }

    // Mark records as deleted (keep metadata for history)
    const ids = expiredFiles.map(f => f.id);
    await supabase
      .from('optimizer_files')
      .update({ deleted_at: now, status: 'expired', storage_path: null })
      .in('id', ids);

    filesDeleted = expiredFiles.length;
    storageFreed = expiredFiles.reduce(
      (sum, f) => sum + (f.optimized_size_bytes || f.original_size_bytes || 0),
      0
    );
  }

  return NextResponse.json({
    cleaned: filesDeleted,
    storageFreedBytes: storageFreed,
    timestamp: now,
  });
}
