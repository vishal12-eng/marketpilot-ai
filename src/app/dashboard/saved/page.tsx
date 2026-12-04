import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { listUserSavedMarkets } from "@/lib/db/markets-repo";

export const dynamic = "force-dynamic";

export default async function SavedMarketsPage() {
  const user = (await getCurrentUser())!;
  const saved = await listUserSavedMarkets(user.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#101410]">
            Saved Markets
          </h1>
          <p className="mt-1 text-sm text-[#5E5E61]">
            Contracts you have bookmarked from Market Explorer.
          </p>
        </div>
        <Link
          href="/markets"
          className="rounded-full bg-[#08482D] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Explore Markets
        </Link>
      </div>

      {saved.length === 0 ? (
        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#101410]">
            No saved markets yet.
          </p>
          <p className="mt-1 text-xs text-[#5E5E61]">
            Bookmark any synced Polymarket or Kalshi contract to track it here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {saved.map((m) => (
            <Link
              key={m.id}
              href={`/markets/${m.id}`}
              className="rounded-[22px] border border-[#DCE5D5] bg-white p-5 hover:bg-[#EDF3E5]/40 transition-colors"
            >
              <span className="inline-block rounded-full bg-[#DAE7C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#08482D] capitalize">
                {m.platform}
              </span>
              <h2 className="mt-3 font-display text-base font-bold text-[#101410]">
                {m.title}
              </h2>
              <p className="mt-2 text-xs text-[#5E5E61]">
                YES {m.yesPrice !== null ? `${Math.round(m.yesPrice * 100)}¢` : "N/A"} •
                Implied{" "}
                {m.impliedProbability !== null ? `${m.impliedProbability}%` : "N/A"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
