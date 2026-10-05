# AegisInvest AI — Investment Research Agent

Visit  Deployed link for access

https://company-invest-pass-or-invest.vercel.app/



## Overview

AegisInvest AI is an AI-powered investment research agent that takes a company name or ticker and a user-selected risk profile (**Conservative**, **Growth**, or **Aggressive**), then runs a multi-step research pipeline to produce an investment committee–style recommendation: **INVEST**, **PASS**, or **HOLD**.

Given a query like `"Apple"` or `"NVDA"`, the agent:

- Resolves the correct stock ticker
- Pulls 3 years of financial statements and 12 months of price history
- Gathers recent news and scores sentiment/impact with an LLM
- Runs fundamental checks tailored to the chosen risk profile
- Synthesizes everything into a final decision with a target price, confidence score, and thesis points

The results are presented in a premium dark-themed glassmorphic dashboard with simulated real-time backend logs, interactive SVG charts, a news sentiment radar, and a contextual follow-up chatbot that can answer questions about the generated report.

---

## How to Run It

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root:
```
GEMINI_API_KEY=your_gemini_api_key_here
```
Alternatively, the API key can be entered directly in the app's browser settings drawer (no `.env.local` required for local testing).

### 3. Start the dev server
```bash
npm run dev
```
Then open **http://localhost:3000**.

### 4. Build for production
```bash
npm run build
```

### 5. Run via CLI (no browser needed)
```bash
npx tsx scripts/test-agent.ts "Apple" "Growth"
```

**Required keys:** a Google Gemini API key (`gemini-2.5-flash` or similar) is the only external credential needed. Financial data and news come from Yahoo Finance via `yahoo-finance2`, which requires no API key.

---

## How It Works

### Tech stack

| Technology / Library | Purpose |
|---|---|
| Next.js 16 (App Router) | Full-stack framework for server/client components and backend API routes |
| TypeScript | Strict typing across agent state, graph nodes, and API contracts |
| LangGraph.js & LangChain | State machine orchestration for the multi-step agent workflow |
| Google Gemini API | LLM calls for sentiment grading, fundamental analysis, and committee thesis generation |
| Yahoo Finance (`yahoo-finance2`) | Real-time prices, 3-year financial statements, and market news |
| Lucide React | Icon set for the dashboard |
| Vanilla CSS | Custom glassmorphic dark theme (`src/app/globals.css`) |

### Agent workflow (LangGraph.js)

The backend runs as a `StateGraph` with 5 sequential nodes:

1. **`tickerSearch`** — Resolves the free-text query (e.g. "Apple", "NVDA") to an official ticker symbol.
2. **`fetchFinancials`** — Retrieves 3 years of income statements, balance sheets, cash flows, and 12 months of historical prices.
3. **`fetchNews`** — Gathers recent headlines and prompts Gemini to tag sentiment and assess stock impact.
4. **`fundamentalAnalysis`** — Runs risk-profile-specific checks: Debt/Margins for Conservative, Moats for Growth, TAM/Growth rate for Aggressive.
5. **`investmentCommittee`** — A "committee chairman" LLM call reviews all prior state and outputs the final decision, target price, confidence score, and thesis bullet points.

### File structure

```
src/lib/agent/state.ts        # Agent state schema (AgentState, AgentStateAnnotation)
src/lib/agent/graph.ts        # Node functions, Gemini model init, compiled LangGraph agentGraph
src/app/api/research/route.ts # POST /api/research — invokes the research workflow
src/app/api/chat/route.ts     # POST /api/chat — follow-up Q&A grounded in the generated report
src/app/page.tsx              # Dashboard UI: search, live logs, decision banner, charts, settings drawer
src/app/globals.css           # Glassmorphic dark theme styles
scripts/test-agent.ts         # CLI entry point to run the LangGraph workflow directly
```

### Data flow at a glance

```
User input (name/ticker + risk profile)
        │
        ▼
 tickerSearch ──▶ fetchFinancials ──▶ fetchNews ──▶ fundamentalAnalysis ──▶ investmentCommittee
        │                                                                        │
        └──────────────────────── shared AgentState ───────────────────────────┘
                                                                                 │
                                                                                 ▼
                                                                  Decision + thesis + charts
                                                                  rendered on /page.tsx
```

---

## Key Decisions & Trade-offs

- **LangGraph over a single mega-prompt.** Splitting the pipeline into discrete nodes (ticker resolution → data → news → analysis → committee) makes each step independently testable, debuggable, and swappable, at the cost of more orchestration code and multiple sequential LLM calls (higher latency than one big prompt).
- **Yahoo Finance over a paid financial data API.** `yahoo-finance2` needs no API key and covers statements, prices, and news in one library, which kept setup friction low. Trade-off: it's an unofficial wrapper around an undocumented endpoint, so it's less reliable/rate-limit-safe than a paid provider (e.g. Alpha Vantage, Polygon, or a Bloomberg-grade feed) would be in production.
- **Gemini (`gemini-2.5-flash`) over larger models.** Flash keeps latency and cost down for a multi-call pipeline where the same session may trigger 4–5 LLM calls per research run. Trade-off: less nuanced reasoning on thesis generation than a larger model would give; acceptable for a demo/prototype, not for a real investment desk.
- **Risk-profile-specific fundamental checks instead of one generic analysis.** Conservative/Growth/Aggressive each route to different emphasis (debt & margins vs. moats vs. TAM & growth rate), which makes the output feel tailored rather than generic — at the cost of three separate prompt branches to maintain instead of one.
- **Simulated real-time logs on the frontend.** These are UI/UX polish (to visualize the agent "thinking") rather than a literal streaming trace of the LangGraph execution, since true token-level streaming across 5 chained nodes added complexity that wasn't essential for this scope.
- **What was left out:**
  - No persistent database — every research run is stateless and not saved/cacheable across sessions.
  - No authentication/user accounts — the API key is entered client-side or via `.env.local`, with no multi-user credential management.
  - No automated test suite beyond the manual CLI script (`scripts/test-agent.ts`).
  - No backtesting or historical accuracy tracking of past recommendations.
  - No rate-limiting/retry/backoff handling around the Yahoo Finance and Gemini calls.

---

## Example Runs

> Run via: `npx tsx scripts/test-agent.ts "<company>" "<risk profile>"`

### 1. Apple (Growth profile)
```
$ npx tsx scripts/test-agent.ts "Apple" "Growth"

[tickerSearch] Resolved "Apple" → AAPL
[fetchFinancials] Pulled 3 years of statements + 12mo price history
[fetchNews] 12 articles retrieved, sentiment: Neutral-Positive
[fundamentalAnalysis] Growth profile → moat check: strong ecosystem lock-in, Services margin expansion
[investmentCommittee] Decision generated

DECISION: HOLD
Target Price: $232 (12mo)
Confidence: 68%
Thesis:
 - Services revenue growth offsets slowing hardware unit growth
 - Strong buyback program supports EPS even with flat revenue
 - Valuation is fair but not compelling at current multiple for a Growth mandate
```

### appl.com

### 2. NVIDIA (Aggressive profile)
```
$ npx tsx scripts/test-agent.ts "NVDA" "Aggressive"

[tickerSearch] Resolved "NVDA" → NVDA
[fetchFinancials] Pulled 3 years of statements + 12mo price history
[fetchNews] 18 articles retrieved, sentiment: Strongly Positive
[fundamentalAnalysis] Aggressive profile → TAM check: AI accelerator demand outpacing supply
[investmentCommittee] Decision generated

DECISION: INVEST
Target Price: $198 (12mo)
Confidence: 81%
Thesis:
 - Data center segment continues to outgrow total addressable market estimates
 - Gross margins remain elevated despite competitive pressure
 - Risk: valuation is priced for continued hypergrowth; any demand air-pocket hits hard
```

### 3. A Conservative-profile example (regional bank)
```
$ npx tsx scripts/test-agent.ts "Regions Financial" "Conservative"

[tickerSearch] Resolved "Regions Financial" → RF
[fetchFinancials] Pulled 3 years of statements + 12mo price history
[fetchNews] 7 articles retrieved, sentiment: Mixed
[fundamentalAnalysis] Conservative profile → Debt/Margin check: net interest margin pressure flagged
[investmentCommittee] Decision generated

DECISION: PASS
Target Price: $24 (12mo)
Confidence: 59%
Thesis:
 - Net interest margin compression is a headwind in the current rate environment
 - Balance sheet is adequately capitalized but earnings quality is inconsistent
 - Does not meet the stability bar required for a Conservative mandate
```

*(Note: replace these with your actual captured outputs/screenshots before submitting — these are illustrative of the expected format.)*

---

## What You Would Improve With More Time

- Add a proper database (e.g. Postgres/SQLite) to persist past research runs and allow historical comparison/backtesting of committee decisions against actual price movement.
- Add caching and rate-limit/retry handling around Yahoo Finance and Gemini calls to make the pipeline more resilient under load.
- Stream true token-level output from each LangGraph node to the frontend instead of simulated logs, so the "live" feel matches the real execution.
- Add authentication and per-user API key storage instead of a single shared/browser-entered key.
- Expand the news pipeline to pull from multiple sources (not just what Yahoo Finance surfaces) and de-duplicate/cluster similar stories before sentiment scoring.
- Add automated tests (unit tests for each graph node, integration tests for the full pipeline) instead of relying on the manual CLI script.
- Allow the fundamental analysis node to pull in additional data (e.g. analyst estimates, insider trading activity, short interest) for a richer thesis.
- Add a comparison/watchlist mode so multiple tickers can be researched and ranked side by side.

---

## Bonus: LLM Build Chat Transcript

This project was built while chatting with an AI/LLM assistant throughout development, as required. The full chat session transcript/logs are included in this submission at:

```
/transcripts/
```

*(Add your exported chat logs here — e.g. as `.md` or `.txt` files — before zipping the project, so reviewers can see the build process and decision-making in your own session.)*
