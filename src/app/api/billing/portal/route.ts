import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getSiteUrl, isStripeConfigured, isSupabaseConfigured } from "@/lib/env";
import { getLocalDb, queryOne } from "@/lib/db/local-db";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe billing portal is unavailable until STRIPE_SECRET_KEY is set." },
      { status: 503 }
    );
  }

  let customerId: string | null = null;
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();
    customerId = data?.stripe_customer_id ?? null;
  } else {
    const db = await getLocalDb();
    const row = queryOne<{ stripe_customer_id: string | null }>(
      db,
      "SELECT stripe_customer_id FROM subscriptions WHERE user_id = ?",
      [user.id]
    );
    customerId = row?.stripe_customer_id ?? null;
  }

  if (!customerId) {
    return NextResponse.json(
      { error: "No active Stripe customer record found for this account." },
      { status: 400 }
    );
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const portal = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${getSiteUrl()}/dashboard/subscription`,
  });

  return NextResponse.json({ ok: true, url: portal.url });
}
