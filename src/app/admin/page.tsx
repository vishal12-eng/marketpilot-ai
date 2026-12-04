import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getAdminOverview } from "@/lib/db/admin-repo";
import { getAiProviderConfig, isStripeConfigured, isSupabaseConfigured } from "@/lib/env";
import { AdminClient } from "@/components/admin/admin-client";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");

  const overview = await getAdminOverview();
  const ai = getAiProviderConfig();

  return (
    <DashboardShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#101410]">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#5E5E61]">
            Monitor users, subscriptions, AI requests, provider health, and audit logs.
          </p>
        </div>

        <AdminClient
          totals={overview.totals}
          initialUsers={overview.users}
          auditLogs={overview.auditLogs}
          usageRecords={overview.usageRecords}
          health={{
            database: isSupabaseConfigured() ? "supabase" : "sqlite",
            aiConfigured: Boolean(ai.mode),
            aiMode: ai.mode,
            aiModel: ai.model,
            stripeConfigured: isStripeConfigured(),
          }}
        />
      </div>
    </DashboardShell>
  );
}
