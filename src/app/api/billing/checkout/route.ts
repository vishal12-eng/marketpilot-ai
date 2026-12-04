import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getPlanLimits, getSiteUrl, isStripeConfigured } from "@/lib/env";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json(
      {
        error:
          "Stripe billing is not configured on this server (STRIPE_SECRET_KEY missing). Paid upgrades cannot be confirmed without Stripe.",
        code: "STRIPE_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { plan?: "pro" | "premium" };
    if (body.plan !== "pro" && body.plan !== "premium") {
      return NextResponse.json({ error: "Select pro or premium plan." }, { status: 400 });
    }

    const planConfig = getPlanLimits(body.plan);
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const siteUrl = getSiteUrl();

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = planConfig.stripePriceId
      ? { price: planConfig.stripePriceId, quantity: 1 }
      : {
          price_data: {
            currency: "usd",
            product_data: { name: `MarketPilot AI ${planConfig.name}` },
            unit_amount: Math.round(planConfig.priceMonthly * 100),
            recurring: { interval: "month" },
          },
          quantity: 1,
        };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: user.email,
      line_items: [lineItem],
      metadata: { userId: user.id, targetPlan: body.plan },
      success_url: `${siteUrl}/dashboard/subscription?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/dashboard/subscription?checkout=canceled`,
    });

    return NextResponse.json({ ok: true, url: session.url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Stripe checkout failed." },
      { status: 500 }
    );
  }
}
