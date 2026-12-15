export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anonKey &&
      url.startsWith("http") &&
      !url.includes("your-project") &&
      !anonKey.includes("your-anon-key")
  );
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(
    isSupabaseConfigured() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY.includes("your-service-role")
  );
}

export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = forwardedProto || url.protocol.replace(":", "") || "http";
  if (host) {
    return `${proto}://${host}`;
  }
  return url.origin;
}

export function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "marketpilot-dev-secret-override-in-production"
  );
}

export interface AiProviderConfig {
  mode: "gemini_direct" | "ai_gateway" | "openai_compatible" | null;
  apiKey: string | null;
  model: string;
  baseUrl?: string;
}

export function getAiProviderConfig(): AiProviderConfig {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey && !geminiKey.startsWith("your-") && !geminiKey.startsWith("replace-")) {
    return {
      mode: "gemini_direct",
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
    };
  }

  const gatewayKey =
    process.env.AI_GATEWAY_API_KEY?.trim() || process.env.VERCEL_OIDC_TOKEN?.trim();
  if (gatewayKey) {
    return {
      mode: "ai_gateway",
      apiKey: gatewayKey,
      model: process.env.AI_GATEWAY_MODEL?.trim() || "google/gemini-2.5-flash",
    };
  }

  const openaiCompatibleKey =
    process.env.OPENAI_API_KEY?.trim() || process.env.AI_API_KEY?.trim();
  if (
    openaiCompatibleKey &&
    !openaiCompatibleKey.startsWith("your-") &&
    !openaiCompatibleKey.startsWith("replace-")
  ) {
    return {
      mode: "openai_compatible",
      apiKey: openaiCompatibleKey,
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
        /\/+$/,
        ""
      ),
    };
  }

  return {
    mode: null,
    apiKey: null,
    model: "unconfigured",
  };
}

export function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  return Boolean(key && (key.startsWith("sk_test_") || key.startsWith("sk_live_")));
}

export function isDirectGoogleOAuthConfigured(): boolean {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return Boolean(
    id &&
      secret &&
      !id.startsWith("your-") &&
      !secret.startsWith("your-")
  );
}

export function isGoogleOAuthConfigured(): boolean {
  return isSupabaseConfigured() || isDirectGoogleOAuthConfigured();
}

export function getPlanLimits(plan: "free" | "pro" | "premium") {
  const proPrice = Number(process.env.NEXT_PUBLIC_PLAN_PRO_PRICE || 29);
  const premiumPrice = Number(process.env.NEXT_PUBLIC_PLAN_PREMIUM_PRICE || 79);

  const catalog = {
    free: {
      name: "Free",
      priceMonthly: 0,
      dailyAnalysesLimit: 3,
      historyRetentionDays: 14,
      paperTradingEnabled: true,
      paperMaxPositions: 5,
      coachDailyMessages: 10,
      stripePriceId: null,
    },
    pro: {
      name: "Pro",
      priceMonthly: Number.isFinite(proPrice) ? proPrice : 29,
      dailyAnalysesLimit: 40,
      historyRetentionDays: 365,
      paperTradingEnabled: true,
      paperMaxPositions: 50,
      coachDailyMessages: 150,
      stripePriceId: process.env.STRIPE_PRICE_PRO_MONTHLY?.trim() || null,
    },
    premium: {
      name: "Premium",
      priceMonthly: Number.isFinite(premiumPrice) ? premiumPrice : 79,
      dailyAnalysesLimit: 250,
      historyRetentionDays: 3650,
      paperTradingEnabled: true,
      paperMaxPositions: 500,
      coachDailyMessages: 1000,
      stripePriceId: process.env.STRIPE_PRICE_PREMIUM_MONTHLY?.trim() || null,
    },
  } as const;

  return catalog[plan];
}
