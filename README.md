# Stocksense-AI

A **stock-market demo** with live symbol search, charts, headlines, and an optional server-side AI analysis endpoint.

**Live demo:** https://stocksense-ai-thiteswapnil1212-hues-projects.vercel.app/

## What it does

- **Dashboard** (`/`) — market overview: index cards (NIFTY 50, S&P 500, NASDAQ, BTC), intraday trend, AI analysis panel, portfolio snapshot, recent signals
- **Portfolio** (`/portfolio`) — holdings, performance vs benchmark, snapshot
- **Workspace** (`/workspace`) — side-by-side stock comparison (e.g. NVDA vs AMD): strength scores, volatility overlay, comparison snapshot, terminal
- **Stock search** (on Portfolio) — live lookup by symbol — the only view that fetches live data (see Honest limits)
- **API routes** — quotes, history, analysis, news, search, trending

## How it works

```mermaid
sequenceDiagram
    participant User
    participant Page as Next.js page
    participant Search as StockSearchPanel
    participant API as /api/search · /api/stocks
    participant YF as yahoo-finance2
    participant AI as /api/analysis · OpenAI SDK
    User->>Page: open / · /portfolio · /workspace
    Page->>Page: render static demo content
    User->>Search: type a symbol
    Search->>API: GET /api/search?q=… · GET /api/stocks/:symbol
    API->>YF: quotes · history
    YF-->>API: market data
    API-->>Search: results
    User->>AI: ask for analysis
    AI->>AI: OpenAI insights
```

```mermaid
flowchart LR
    User([Trader]) --> App["Next.js 15 app<br/>app/ + components/"]
    App --> Search["StockSearchPanel<br/>only live-data view"]
    Search --> API["API routes<br/>/api/search · /api/stocks<br/>/api/analysis · /api/news · /api/trending"]
    API --> YF["yahoo-finance2<br/>quotes · history"]
    API --> AI["OpenAI SDK<br/>AI insights · Q&A"]
    App --> Charts["Recharts<br/>interactive charts · 3D view"]
    App --> Store["Optional cache / rate limit<br/>Upstash Redis"]
    App --> Video["public/videos<br/>sign-in background video"]
```

## API

| Route | What it does |
|---|---|
| `GET /api/search?q=…` | Symbol search |
| `GET /api/stocks/:symbol?range=1mo&interval=1d` | Quote + history (yahoo-finance2) |
| `POST /api/analysis/:symbol` | Optional AI analysis; disabled unless `ENABLE_AI_ANALYSIS=true`, rate-limited per client IP |
| `GET /api/news` | Market news |
| `GET /api/trending` | Trending tickers |

## Honest limits — read this first

- **Dashboard, Portfolio and Workspace show static demo data.** Their numbers are hardcoded in the components (`components/DashboardPreview.tsx`, `components/PortfolioTerminalScreen.tsx`, `components/WorkspaceScreen.tsx`). The UI now labels these surfaces as demo/sample data and disables their non-functional controls.
- **Only stock search fetches live data** (`components/StockSearchPanel.tsx` on the Portfolio page → `/api/search`, `/api/stocks`, `/api/stocks/:symbol/news` → yahoo-finance2).
- **AI analysis is opt-in.** It stays disabled unless `ENABLE_AI_ANALYSIS=true` and `OPENAI_API_KEY` are configured. Requests are input-limited and rate-limited. Copy `.env.example` to `.env.local` for local configuration; never commit real keys.
- **Dashboard layout defect** (seen 2026-11-20 at 1919×998): cards overlap and clip each other, and the fixed AI Copilot bar covers the chart and the signals table.
- **Accounts are not connected.** Sign-in and sign-up pages clearly state that no credentials are collected and no session or account is created.
- **Portfolio Snapshot shows N/A** for Value, P&L and This week, and Headlines is empty, on the live demo (seen 2026-11-20).
- **Repo is about 110 MB because of two videos.** `public/videos/` holds `hero-bg.mp4` (~30 MB, used on sign-in) and `market.mp4` (~79 MB, currently unused). The code itself is small.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15.5.29 (App Router) · React 19.3 · TypeScript |
| Styling | Tailwind CSS v3 · Framer Motion · lucide-react |
| Market data | yahoo-finance2 |
| AI | OpenAI SDK |
| Charts | Recharts · @react-three/fiber + @react-three/drei (3D view) |
| Cache / rate limiting | Optional Upstash Redis |
| Auth / database | Neon Postgres + Managed Better Auth (demo mode when unconfigured) |
| Validation | Zod |

Next.js was upgraded to the patched 15.5 line after earlier 15.2.x releases were blocked/flagged for React Server Components security issues.

## Project structure

```text
app/                Pages (/, /portfolio, /workspace) + API routes (analysis, news, search, stocks, trending)
components/         AppShell, DashboardPreview, PortfolioTerminalScreen, WorkspaceScreen,
                    StockSearchPanel, StockSenseDashboard (3D), VideoBackground, ...
public/videos/      hero-bg.mp4, market.mp4 (~110 MB — see Honest limits)
```

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

Copy `.env.example` to `.env.local` if you want optional OpenAI analysis or Upstash Redis caching/rate limiting. Live stock search works without those keys.

## Disclaimer

Educational project — not financial advice. Market data may be delayed; verify before making decisions.


## Authentication and database (Neon)

StockSense uses **Neon Postgres + Managed Better Auth**. The legacy
`supabase/migrations/` files are kept for history only; new setups run
`neon/migrations/202612150001_stocksense_neon.sql` in the Neon SQL Editor
after enabling Managed Better Auth on the branch.

Set `DATABASE_URL` (server secret, pooled), `NEON_AUTH_BASE_URL`, and
`NEON_AUTH_COOKIE_SECRET` (32+ characters) in the hosting environment, and
add the production origin as a trusted domain in Neon Auth. When these are
missing, the app runs in clearly labelled local demo mode and collects no
credentials. Account API routes verify the Neon session server-side and
scope every query by user id; `DATABASE_URL` never reaches the browser.
