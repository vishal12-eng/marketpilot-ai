import { getCurrentUser } from "@/lib/auth/session";
import { getUserDailyUsageCount } from "@/lib/db/analysis-repo";
import { getPlanLimits, isStripeConfigured } from "@/lib/env";
import { SubscriptionClient } from "@/components/subscription/subscription-client";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage() {
  const user = (await getCurrentUser())!;
  const dailyUsed = await getUserDailyUsageCount(user.id, "market_analysis");

  const free = getPlanLimits("free");
  const pro = getPlanLimits("pro");
  const premium = getPlanLimits("premium");
  const current = getPlanLimits(user.plan);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Billing &amp; Usage
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
          Subscription
        </h1>
        <p className="mt-1 text-sm text-[#5E5E61]">
          Manage your plan, monitor daily AI usage, and open Stripe billing.
        </p>
      </div>

      <SubscriptionClient
        currentPlan={user.plan}
        subscriptionStatus={user.subscriptionStatus}
        dailyUsed={dailyUsed}
        dailyLimit={current.dailyAnalysesLimit}
        stripeConfigured={isStripeConfigured()}
        plans={[
          { id: "free", ...free },
          { id: "pro", ...pro },
          { id: "premium", ...premium },
        ]}
      />
    </div>
  );
}
