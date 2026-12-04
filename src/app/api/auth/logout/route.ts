import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/db/auth-repo";

export async function POST() {
  const user = await getCurrentUser();
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  await clearSessionCookie();
  if (user) {
    await logAuditEvent({
      userId: user.id,
      action: "auth.logout",
      resourceType: "users",
      resourceId: user.id,
    });
  }
  return NextResponse.json({ ok: true });
}
