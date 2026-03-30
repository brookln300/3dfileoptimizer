import { createClient as createSupabaseClient } from '@supabase/supabase-js';

// Server-side client with service role for cron/admin operations
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
