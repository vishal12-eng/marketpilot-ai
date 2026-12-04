import { getCurrentUser } from "@/lib/auth/session";
import { listUserAnalyses } from "@/lib/db/analysis-repo";
import { HistoryClient } from "@/components/history/history-client";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const user = (await getCurrentUser())!;
  const analyses = await listUserAnalyses(user.id, { limit: 60 });

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Persisted Research Archive
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
          Analysis History
        </h1>
        <p className="mt-1 text-sm text-[#5E5E61]">
          Review, star, compare, or delete your persisted AI market assessments.
        </p>
      </div>

      <HistoryClient initialAnalyses={analyses} />
    </div>
  );
}
