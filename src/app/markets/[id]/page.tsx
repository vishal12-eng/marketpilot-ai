import { notFound } from "next/navigation";
import Link from "next/link";
import { LandingNav } from "@/components/landing/landing-nav";
import { MarketDetailClient } from "@/components/markets/market-detail-client";
import { getCurrentUser } from "@/lib/auth/session";
import { getMarketByIdOrSlug, listUserSavedMarkets } from "@/lib/db/markets-repo";

export const dynamic = "force-dynamic";

export default async function MarketDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const [user, detail] = await Promise.all([
    getCurrentUser(),
    getMarketByIdOrSlug(id),
  ]);

  if (!detail) {
    notFound();
  }

  const saved = user
    ? (await listUserSavedMarkets(user.id)).some((m) => m.id === detail.market.id)
    : false;

  return (
    <div className="min-h-screen bg-[#F5F8EF] text-[#101410]">
      <LandingNav user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
        <Link
          href="/markets"
          className="inline-block text-xs font-semibold text-[#08482D] hover:underline"
        >
          ← Back to Market Explorer
        </Link>
        <MarketDetailClient
          market={detail.market}
          history={detail.history}
          isSavedInitial={saved}
          isSignedIn={Boolean(user)}
        />
      </main>
    </div>
  );
}
