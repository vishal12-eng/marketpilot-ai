# MarketPilot AI — Deployment & Environment Checklist

## Environment Variable Checklist

| Variable | Required? | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes (Prod) | Canonical URL (e.g. `https://marketpilot-ai.vercel.app`) |
| `AUTH_SECRET` | Yes (Prod) | Random 32+ char HMAC secret for session cookies |
| `GEMINI_API_KEY` or `AI_GATEWAY_API_KEY` | Recommended | Enables Gemini Vision extraction, 7-stage analysis, and AI Coach |
| `NEXT_PUBLIC_SUPABASE_URL` | Recommended (Prod) | Supabase Project URL for persistent PostgreSQL, Auth & Storage |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Recommended (Prod) | Supabase Anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Recommended (Prod) | Server-side Supabase service role key |
| `STRIPE_SECRET_KEY` | Optional | Enables real Stripe Checkout & Billing Portal |
| `STRIPE_WEBHOOK_SECRET` | Optional | Verifies Stripe webhook signatures before activating plans |
| `NEWS_API_KEY` | Optional | Enhances Google News RSS with NewsAPI articles |
| `KALSHI_API_KEY` | Optional | Optional authenticated Kalshi access |
| `LOCAL_ADMIN_EMAIL` / `LOCAL_ADMIN_PASSWORD` | Local/Bootstrap | Initial admin account credentials |

## Database Setup (Supabase PostgreSQL)

Apply the migrations in order:
1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_rls.sql`
