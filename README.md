# AegisInvest AI - Investment Research Agent

AegisInvest AI is a state-of-the-art **AI Investment Research Agent** application. It conducts multi-step financial research on a company name or ticker, retrieves historical financial statements and news headlines, analyzes qualitative risks, and generates an investment committee recommendation (**INVEST**, **PASS**, or **HOLD**) tailored to the user's risk profile (**Conservative**, **Growth**, or **Aggressive**).

This application features a premium dark-themed glassmorphic dashboard complete with simulated backend logs, interactive SVG charts, news sentiment radar, and a contextual follow-up chatbot.

---

## 🛠️ Technology Stack

| Technology / Library | Purpose |
| :--- | :--- |
| **Next.js 16 (App Router)** | Full-stack framework for React server/client components and backend API endpoints. |
| **TypeScript** | Strict static typing for all interfaces, agent states, and API responses. |
| **LangGraph.js & LangChain** | State machine library that coordinates node execution steps and builds multi-agent workflows. |
| **Google Gemini API** | Advanced LLM models (e.g. `gemini-2.5-flash`) for sentiment grading, equity analysis, and committee thesis generation. |
| **Yahoo Finance (`yahoo-finance2`)** | Pulls real-time prices, 3-year cash flows, balance sheets, income statements, and market news. |
| **Lucide React** | Premium icon pack for dashboard elements. |
| **Vanilla CSS** | Modern custom-themed styles (`src/app/globals.css`) with glassmorphic cards and glows. |

---

## 📈 Agent Workflow (LangGraph.js)

The backend research agent operates as a **StateGraph** with 5 sequential nodes:

```mermaid
graph TD
    Start([User Request]) --> Search[tickerSearch Node]
    Search --> Financials[fetchFinancials Node]
    Financials --> News[fetchNews Node]
    News --> Fundamental[fundamentalAnalysis Node]
    Fundamental --> Decision[investmentCommittee Node]
    Decision --> End([Finalized Report])
```

### Node Operations:
1. **`tickerSearch`**: Resolves the user search term (e.g., "Apple" or "NVDA") to an official stock ticker symbol.
2. **`fetchFinancials`**: Pulls 3 years of income statements, balance sheets, and cash flows alongside 12-month historical stock prices.
3. **`fetchNews`**: Gathers recent articles and prompts Gemini to assign sentiment tags and evaluate stock impact.
4. **`fundamentalAnalysis`**: Runs custom financial checks depending on the risk profile (focuses on Debt/Margins for Conservative, TAM/Growth for Aggressive, Moats for Growth).
5. **`investmentCommittee`**: Committee chairman LLM reviews the research and publishes the final decision, target price, confidence score, and thesis points.

---

## 📂 File Structure

- **[src/lib/agent/state.ts](./src/lib/agent/state.ts)**: Declares the agent state schema (`AgentState` and `AgentStateAnnotation`).
- **[src/lib/agent/graph.ts](./src/lib/agent/graph.ts)**: Defines the node functions, initializes the Gemini LLM model, compiles the LangGraph sequence, and exports the `agentGraph`.
- **[src/app/api/research/route.ts](./src/app/api/research/route.ts)**: `POST /api/research` endpoint to invoke the research workflow.
- **[src/app/api/chat/route.ts](./src/app/api/chat/route.ts)**: `POST /api/chat` conversational endpoint that feeds generated equity analysis directly into the system context for follow-up questions.
- **[src/app/page.tsx](./src/app/page.tsx)**: React client component displaying search inputs, simulated real-time logs, decision banners, tables, SVG charts, and the credential settings drawer.
- **[src/app/globals.css](./src/app/globals.css)**: Glassmorphic dark styling sheet.
- **[scripts/test-agent.ts](./scripts/test-agent.ts)**: CLI script to run the LangGraph workflow directly from the command line.

---

## ⚙️ How to Setup & Run

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the root of the project:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```
*(You can also input your API key directly in the application's browser settings drawer).*

### 3. Start Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 4. Build for Production
```bash
npm run build
```

### 5. CLI Test Script
Test the agent in the command line using:
```bash
npx tsx scripts/test-agent.ts "Apple" "Growth"
```
