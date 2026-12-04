import { createClient } from "@supabase/supabase-js";
import { isServiceRoleConfigured } from "@/lib/env";

export function createSupabaseAdminClient() {
  if (!isServiceRoleConfigured()) {
    throw new Error("Supabase service role is not configured.");
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
