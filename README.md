<!-- NEW README -->

# AegisInvest AI: Investment Research Agent

Live demo: https://company-invest-pass-or-invest.vercel.app/

## Overview

AegisInvest AI is an AI-powered investment research agent. The user enters a company name or ticker and chooses a risk profile (**Conservative**, **Growth** or **Aggressive**). The agent runs a multi-step research pipeline and produces an investment-committee style recommendation: **INVEST**, **PASS** or **HOLD**.

For a query such as `"Apple"` or `"NVDA"`, the agent:

- Resolves the correct stock ticker
- Pulls 3 years of financial statements and 12 months of price history
- Gathers recent news and scores sentiment and impact with an LLM
- Runs fundamental checks tailored to the chosen risk profile
- Synthesizes everything into a final decision with a confidence score and thesis points

Results appear in a dark/light themed glassmorphic dashboard with progress logs, an interactive SVG price chart, a news sentiment radar, saved analyses, a downloadable Markdown report and a follow-up chatbot that answers questions about the generated report.

---

## How to Run It

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root. Only the provider(s) you want to use need a key:

```
GEMINI_API_KEY=your_gemini_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
GROQ_API_KEY=your_groq_api_key_here
```

- `GEMINI_API_KEY` is used by default. Alternatively, a Gemini key can be pasted in the app's Settings drawer for local testing (it is stored in the browser's `localStorage` and sent with requests, so avoid this on shared or public deployments).
- `OPENAI_API_KEY` and `GROQ_API_KEY` are read **only** from server environment variables.
- Never commit `.env.local`.

### 3. Start the dev server
```bash
npm run dev
```
Open http://localhost:3000.

### 4. Build for production
```bash
npm run build
npm start
```

### 5. Run via CLI (no browser)
```bash
npx tsx scripts/test-agent.ts "Apple" "Growth"
```
`tsx` is not listed in `package.json`, so `npx` downloads it on first use.

**Required credentials:** at least one LLM provider key (Gemini, OpenAI or Groq). Financial data and news come from Yahoo Finance through `yahoo-finance2`, which needs no key.

---

## Automated AWS EC2 Deployment (Terraform + Ansible)

The `terraform/` and `ansible/` directories automate provisioning and configuring AegisInvest AI on an Ubuntu 22.04 AWS EC2 instance (`ap-south-1`, `t3.small`) behind Nginx and `systemd`:

1. **Generate SSH key & configure AWS CLI** (from Ubuntu / WSL):
   ```bash
   aws configure
   ssh-keygen -t rsa -b 4096 -f ~/.ssh/aegis-invest-key -N ""
   chmod 400 ~/.ssh/aegis-invest-key
   ```
2. **Provision infrastructure with Terraform**:
   ```bash
   cd terraform
   terraform init
   terraform validate
   terraform plan
   terraform apply
   ```
3. **Configure & deploy with Ansible**:
   Update `ansible/inventory.ini` with the `public_ip` output from Terraform, export your API key(s), and run:
   ```bash
   cd ../ansible
   export GEMINI_API_KEY="your_gemini_api_key_here"
   ansible aegis_servers -m ping
   ansible-playbook playbook.yml --syntax-check
   ansible-playbook playbook.yml
   ```
   Re-running `ansible-playbook playbook.yml` verifies idempotency (`changed=0`, `failed=0`).
4. **Teardown when finished**:
   ```bash
   cd ../terraform
   terraform destroy
   ```

---

## How It Works

### Tech stack

| Technology / Library | Purpose |
|---|---|
| Next.js 16 (App Router), React 19 | Full-stack framework: dashboard UI and backend API routes |
| TypeScript | Typing for state, nodes and API contracts |
| LangGraph.js and LangChain | State-machine orchestration of the research workflow; unified LLM interface |
| Google Gemini (`gemini-2.5-flash` default, `gemini-2.5-pro` optional) | Default LLM provider |
| OpenAI (`gpt-4o-mini`) | Optional LLM provider (chat route) |
| Groq (`llama-3.3-70b-versatile`) | Optional LLM provider (chat route) |
| Yahoo Finance (`yahoo-finance2`) | Prices, financial statements and news |
| Lucide React | Icons |
| Vanilla CSS | Custom theme in `src/app/globals.css` |

### Agent workflow (LangGraph.js)

The research backend is a `StateGraph` with 5 sequential nodes sharing one state object:

1. **`tickerSearch`**: resolves the free-text query to an official ticker.
2. **`fetchFinancials`**: retrieves 3 years of income statements, balance sheets and cash flows, plus 12 months of prices.
3. **`fetchNews`**: gathers recent headlines and asks the LLM to tag sentiment and impact.
4. **`fundamentalAnalysis`**: risk-profile-specific checks (debt and margins for Conservative, moats for Growth, TAM and growth rate for Aggressive).
5. **`investmentCommittee`**: a "committee chairman" LLM call reviews all prior state and outputs the decision, confidence score and thesis.

### API routes

Both routes accept and return JSON and use `POST`.

#### `POST /api/research`

Runs the full workflow.

| Request field | Type | Notes |
|---|---|---|
| `companyQuery` | string, **required** | Company name or ticker |
| `profile` | string | Defaults to `"Growth"` |
| `provider` | string | `"gemini"` (default), `"openai"` or `"groq"` |
| `apiKey` | string | Optional user-supplied Gemini key |
| `modelName` | string | Optional model name |
| `ticker`, `financialData`, `newsSentiment` | any | Optional cached data from a previous run of the same stock (used when re-analysing under a different risk profile) |

Success (200) returns: `ticker`, `financialData`, `newsSentiment`, `analysisText`, `decision`, `reasoning`, `confidenceScore`, `logs`, `provider`.
Errors: `400` if `companyQuery` is missing or not a string; `500` for any other failure (`{ "error": "..." }`).

#### `POST /api/chat`

Answers follow-up questions about a generated report.

| Request field | Type | Notes |
|---|---|---|
| `message` | string, **required** | The user's question |
| `history` | array of `{ role, content }` | Previous turns |
| `financialData` | object | The report's data (resent each request) |
| `analysisText` | string | The report's analysis text |
| `provider`, `modelName`, `apiKey` | string | Provider selection and optional Gemini key |

Success (200) returns: `content` and `provider` (the provider that actually answered).
Errors: `400` if `message` is missing or not a string; `500` otherwise.

The chat endpoint is stateless: the frontend resends the report and conversation history on every call. If a provider hits a rate limit (HTTP 429, quota or "too many requests" errors), the route falls back in a circular order **Gemini → Groq → OpenAI → Gemini**, trying up to three providers.

### File structure

```
src/lib/agent/state.ts        # Agent state schema (AgentState, AgentStateAnnotation)
src/lib/agent/graph.ts        # Node functions, model setup, compiled LangGraph agentGraph
src/app/api/research/route.ts # POST /api/research
src/app/api/chat/route.ts     # POST /api/chat (multi-provider with rate-limit fallback)
src/app/page.tsx              # Dashboard: search, progress steps, charts, sentiment, chat, settings
src/app/globals.css           # Dark/light glassmorphic theme
scripts/test-agent.ts         # CLI entry point for the workflow
```

### Data flow at a glance

```
Browser (page.tsx)
   │  POST /api/research { companyQuery, profile, provider, ... }
   ▼
Route handler ──▶ agentGraph.invoke()
                    tickerSearch ─▶ fetchFinancials ─▶ fetchNews ─▶ fundamentalAnalysis ─▶ investmentCommittee
                         │                │                │                  │                      │
                         └─ Yahoo Finance ┘      LLM provider (Gemini / OpenAI / Groq) ─────────────┘
   ▼
JSON report ──▶ dashboard, localStorage (saved analyses)
   │
   │  POST /api/chat { message, history, financialData, analysisText, ... }
   ▼
Chat route ──▶ LLM provider (with rate-limit fallback) ──▶ { content, provider }
```

---

## Features

- Risk-profile-aware recommendations (INVEST / PASS / HOLD) with confidence score
- Interactive SVG price chart with hover tooltip
- News sentiment gauge and per-article impact assessment
- Follow-up chatbot grounded in the generated report
- Provider selector: Gemini, Groq (Llama 3) or OpenAI
- Saved analyses stored in the browser (`localStorage`) and reloadable
- Re-analysis of the same stock under a different profile reuses cached data
- Download report as Markdown
- Dark and light theme toggle

---

## Key Decisions and Trade-offs

- **LangGraph over a single mega-prompt.** Discrete nodes are independently testable and swappable, at the cost of more orchestration code and several sequential LLM calls (higher latency).
- **Yahoo Finance over a paid data API.** `yahoo-finance2` needs no key and covers statements, prices and news, which kept setup simple. It is an unofficial wrapper over undocumented endpoints, so it is less reliable and less rate-limit-safe than a paid provider.
- **Multiple LLM providers.** Gemini, Groq and OpenAI can be selected, and the chat route falls back automatically on rate limits. Flash-class models keep latency and cost low for a multi-call pipeline, at the cost of less nuanced reasoning than larger models.
- **Stateless backend.** No server database. The client keeps reports and resends the context. This keeps the backend simple and scalable but makes payloads larger and means the server trusts client-supplied report data.
- **Risk-profile-specific analysis.** Three prompt branches give tailored output but must be maintained separately.
- **Simulated progress steps.** The 13 visible steps advance on a timer (every 2 seconds) and are a UI illustration, not live node execution. The real `logs` array returned by the server is shown after completion. True streaming was left out to limit complexity.

---

## Known Limitations

- No authentication, no rate limiting and no request-size limits on the API routes.
- Validation is minimal: only `companyQuery` (research) and `message` (chat) are checked. `profile`, `provider` and `history` are not validated.
- Error messages from the server are returned to the client as-is, and most failures return `500`.
- A user-supplied Gemini key is stored in plain text in `localStorage` and sent in request bodies.
- The chat route trusts `financialData` and `analysisText` sent by the client.
- Provider fallback is triggered only by rate-limit errors, and the research workflow has no retry or backoff around Yahoo Finance or LLM calls.
- Long research runs may hit serverless execution time limits on the hosting platform.
- Reports live only in the browser (`localStorage`), with no server persistence.
- No automated tests beyond the manual CLI script.
- LLM output can be inaccurate. Recommendations are for demonstration only and are **not financial advice**.

---

## Example Runs

> Run via: `npx tsx scripts/test-agent.ts "<company>" "<risk profile>"`
>
> **Replace the placeholders below with your own captured output or screenshots before submitting.**

```
[PASTE REAL OUTPUT HERE]
```

(Add one run each for Growth, Aggressive and Conservative profiles, and a screenshot of the dashboard.)

---

## What I Would Improve With More Time

- Add schema validation (e.g. Zod) and more precise HTTP status codes (400, 401, 429, 502, 503).
- Add authentication and per-user or per-IP rate limiting; remove the browser-stored key or restrict it.
- Store reports server-side (database) and pass only an ID to the chat route.
- Add retries with exponential backoff and caching for Yahoo Finance and LLM calls; broaden provider fallback.
- Stream real node progress to the frontend (Server-Sent Events) instead of timed steps.
- Add unit tests for each graph node and integration tests for both API routes.
- Pull multiple news sources and de-duplicate stories before sentiment scoring.
- Add richer fundamentals (analyst estimates, insider activity, short interest) and a side-by-side watchlist comparison.

---

## LLM Build Chat Transcript

This project was built with an AI assistant. Transcripts are included in:

```
/transcripts/
```

(Add your exported chat logs here before zipping the project.)


<!-- OLD README -->

<!-- # AegisInvest AI — Investment Research Agent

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

*(Add your exported chat logs here — e.g. as `.md` or `.txt` files — before zipping the project, so reviewers can see the build process and decision-making in your own session.)* -->
