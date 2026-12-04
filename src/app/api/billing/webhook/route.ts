import Stripe from "stripe";
import { NextResponse } from "next/server";
import { isStripeConfigured, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { execAndPersist, getLocalDb } from "@/lib/db/local-db";
import { createNotification, logAuditEvent } from "@/lib/db/auth-repo";

export async function POST(request: Request) {
  if (!isStripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe webhook unconfigured." }, { status: 503 });
  }

  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await request.text();
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid signature." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId;
    const targetPlan = session.metadata?.targetPlan as "pro" | "premium" | undefined;

    if (userId && targetPlan) {
      if (isSupabaseConfigured()) {
        const admin = createSupabaseAdminClient();
        await admin
          .from("subscriptions")
          .update({
            plan: targetPlan,
            status: "active",
            stripe_customer_id: String(session.customer || ""),
            stripe_subscription_id: String(session.subscription || ""),
            updated_at: now,
          })
          .eq("user_id", userId);
      } else {
        const db = await getLocalDb();
        execAndPersist(
          db,
          `UPDATE subscriptions SET plan = ?, status = 'active', stripe_customer_id = ?, stripe_subscription_id = ?, updated_at = ? WHERE user_id = ?`,
          [
            targetPlan,
            String(session.customer || ""),
            String(session.subscription || ""),
            now,
            userId,
          ]
        );
      }
      await createNotification({
        userId,
        title: `Subscription Active: ${targetPlan.toUpperCase()}`,
        body: "Stripe confirmed your subscription payment.",
        category: "billing",
      });
      await logAuditEvent({
        userId,
        action: "billing.checkout_confirmed",
        resourceType: "subscriptions",
        details: { plan: targetPlan },
      });
    }
  } else if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      await admin
        .from("subscriptions")
        .update({ plan: "free", status: "canceled", updated_at: now })
        .eq("stripe_subscription_id", sub.id);
    } else {
      const db = await getLocalDb();
      execAndPersist(
        db,
        `UPDATE subscriptions SET plan = 'free', status = 'canceled', updated_at = ? WHERE stripe_subscription_id = ?`,
        [now, sub.id]
      );
    }
  }

  return NextResponse.json({ received: true });
}
