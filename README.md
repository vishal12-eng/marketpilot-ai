# MarketPilot AI

> **"Understand Markets. Discover the Signals."**

An AI-powered prediction market intelligence SaaS platform designed with a soft-mint studio aesthetic, featuring a physics-driven curved 3D cylinder carousel, Gemini Vision screenshot extraction, live Polymarket & Kalshi connectors, a 7-stage evidence & risk analysis pipeline, simulated paper trading, an educational AI Coach, Stripe billing, and a protected Admin Console.

## Key Capabilities

- **Curved 3D Cylinder Market Carousel**: `requestAnimationFrame` geometry with drag, touch, momentum, and `prefers-reduced-motion` support (labeled demonstration data on the landing page, strictly separated from live feeds).
- **AI Market Analyzer**: Supports screenshot upload (PNG/JPG/JPEG/WEBP, magic-byte validated), market URL parsing, title search, and synced provider selection. Uses Gemini Vision (`GEMINI_API_KEY` or Vercel AI Gateway) without hallucinating unclear values.
- **7-Stage Research Pipeline**: Input Extraction → Live Market Data → News Research (Google News RSS / NewsAPI) → Evidence Evaluation → AI Probability Assessment → Risk Identification → Conservative `YES` / `NO` / `PASS` Report.
- **Market Explorer & Detail Views**: Live Polymarket Gamma API & Kalshi Trade API v2 sync with honest connection status, Recharts historical probability charts, resolution criteria, and bookmarking.
- **Paper Trading Simulator**: Virtual $10,000 practice portfolio with open/close positions, realized/unrealized P&L, and transaction logs (strictly simulated—never real money).
- **AI Coach**: Educational Gemini assistant grounded in prediction market concepts and user reports.
- **Authentication, Billing & Admin**: Full Auth (Email/Password, Google OAuth via Supabase, verification, password reset), Onboarding, Stripe Checkout/Portal/Webhooks, and Admin Console.

## Local Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Leave `NEXT_PUBLIC_SUPABASE_URL` blank to run locally with the built-in relational SQLite (`sql.js`) database in `data/marketpilot.db`. Configure `GEMINI_API_KEY` (or `AI_GATEWAY_API_KEY`) to enable live Gemini Vision and analysis generation.
