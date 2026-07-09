import { StateGraph, START, END } from "@langchain/langgraph";
import { AgentStateAnnotation, AgentState } from "./state";
import YahooFinance from "yahoo-finance2";
const yahooFinance = new YahooFinance();
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatOpenAI } from "@langchain/openai";
import { ChatGroq } from "@langchain/groq";

try {
  (yahooFinance as any).suppressNotices?.(['yahooFinance.suppressNotices']);
} catch (e) {
  // Ignore if not supported in this version
}

// Helper to initialize LLM dynamically with local key or environment key by provider
function getModelByProvider(provider: string, state: typeof AgentStateAnnotation.State) {
  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OpenAI API Key is missing in backend environment variables (OPENAI_API_KEY).");
    }
    return new ChatOpenAI({
      model: "gpt-4o-mini", // Cost-effective and highly capable default OpenAI model
      apiKey: apiKey,
      temperature: 0.1,
    });
  } else if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("Groq API Key is missing in backend environment variables (GROQ_API_KEY).");
    }
    return new ChatGroq({
      model: "llama-3.3-70b-versatile", // Fast, accurate Groq model
      apiKey: apiKey,
      temperature: 0.1,
    });
  } else {
    // Default to Gemini
    const apiKey = state.apiKey || process.env.GEMINI_API_KEY;
    const modelName = state.modelName || "gemini-2.5-flash";

    if (!apiKey) {
      throw new Error("Gemini API Key is missing. Please configure GEMINI_API_KEY in your environment or Settings.");
    }

    return new ChatGoogleGenerativeAI({
      model: modelName,
      apiKey: apiKey,
      temperature: 0.1,
    });
  }
}

// Helper to invoke LLM with circular fallback to other providers on rate limits (429)
async function invokeWithFallback(
  state: typeof AgentStateAnnotation.State,
  prompt: any,
  logs: string[]
): Promise<{ response: any; provider: "gemini" | "openai" | "groq" }> {
  let attempted: string[] = [];
  let currentProvider = (state.provider || "gemini") as "gemini" | "openai" | "groq";

  const checkRateLimit = (error: any) => {
    const errorStr = String(error?.message || error || "").toLowerCase();
    return (
      errorStr.includes("429") ||
      errorStr.includes("quota") ||
      errorStr.includes("rate limit") ||
      errorStr.includes("ratelimit") ||
      errorStr.includes("too many requests")
    );
  };

  while (attempted.length < 3) {
    attempted.push(currentProvider);
    try {
      const model = getModelByProvider(currentProvider, state);
      const response = await model.invoke(prompt);
      return { response, provider: currentProvider };
    } catch (error: any) {
      const isRateLimit = checkRateLimit(error);
      const isLastAttempt = attempted.length === 3;

      if (isRateLimit && !isLastAttempt) {
        // Circular fallback strategy: gemini -> groq -> openai -> gemini
        let nextProvider: "gemini" | "openai" | "groq" = "gemini";
        if (currentProvider === "gemini") nextProvider = "groq";
        else if (currentProvider === "groq") nextProvider = "openai";
        else nextProvider = "gemini";

        console.warn(`Rate limit hit on ${currentProvider}. Switching to fallback provider: ${nextProvider}`);
        logs.push(`⚠️ Rate Limit hit on ${currentProvider.toUpperCase()} API. Automatically switching to ${nextProvider.toUpperCase()}...`);
        currentProvider = nextProvider;
        continue;
      }
      
      if (isLastAttempt) {
        logs.push(`❌ All providers (Gemini, Groq, OpenAI) failed to invoke model.`);
      }
      throw error;
    }
  }
  throw new Error("Failed to invoke LLM after attempting all fallback options.");
}

// Helper to parse JSON safely, removing markdown code fences
function parseJSON(text: string) {
  try {
    const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleanText);
  } catch (e) {
    // If JSON parsing fails, try to find JSON block in the string
    try {
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (innerErr) {
      // Ignore
    }
    throw new Error(`Failed to parse JSON response from LLM: ${text}`);
  }
}

// Node 1: Search Stock Ticker
async function tickerSearchNode(state: typeof AgentStateAnnotation.State) {
  if (state.ticker) {
    return {
      ticker: state.ticker,
      logs: [`Using cached ticker: ${state.ticker}`]
    };
  }
  const query = state.companyQuery.trim();
  const searchLogs = [`Initializing research for: "${query}"`];

  try {
    searchLogs.push(`Searching Yahoo Finance for ticker matching: "${query}"`);
    const searchResult = await yahooFinance.search(query);
    
    // Find the first equity (stock) or trust/ETF
    const quotes = searchResult.quotes || [];
    const validQuote = quotes.find(
      q => q.quoteType === "EQUITY" || q.quoteType === "ETF" || q.quoteType === "MUTUALFUND"
    ) || quotes[0];

    if (!validQuote || !validQuote.symbol) {
      throw new Error(`Could not find a stock symbol for "${query}". Please check the spelling.`);
    }

    const symbol = validQuote.symbol;
    const name = validQuote.shortname || validQuote.longname || symbol;
    searchLogs.push(`Ticker identified: ${symbol} (${name})`);

    return {
      ticker: symbol,
      logs: searchLogs,
    };
  } catch (error: any) {
    searchLogs.push(`Error identifying ticker: ${error.message || error}`);
    throw error;
  }
}

// Node 2: Fetch Financial Data
async function fetchFinancialsNode(state: typeof AgentStateAnnotation.State) {
  const ticker = state.ticker;
  if (state.financialData && Object.keys(state.financialData).length > 0) {
    return {
      financialData: state.financialData,
      logs: [`Using cached financial statements and price history for ${ticker}.`]
    };
  }
  const fetchLogs = [`Fetching financial metrics and reports for ticker: ${ticker}`];

  try {
    // Fetch key modules
    const quoteSummary = await yahooFinance.quoteSummary(ticker, {
      modules: [
        "summaryDetail",
        "financialData",
        "defaultKeyStatistics",
        "balanceSheetHistory",
        "incomeStatementHistory",
        "cashflowStatementHistory",
        "price"
      ]
    });

    fetchLogs.push(`Financial summaries and statements retrieved successfully.`);

    // Fetch 12-month historical monthly stock price data for visualization
    fetchLogs.push(`Fetching historical stock prices for ${ticker}...`);
    const today = new Date();
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(today.getFullYear() - 1);
    
    let chartData: any[] = [];
    try {
      const history = await yahooFinance.historical(ticker, {
        period1: oneYearAgo.toISOString().split("T")[0],
        period2: today.toISOString().split("T")[0],
        interval: "1mo"
      });
      chartData = history.map((item: any) => ({
        date: new Date(item.date).toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        close: parseFloat(item.close.toFixed(2)),
        volume: item.volume
      }));
      fetchLogs.push(`Historical prices retrieved (${chartData.length} data points).`);
    } catch (e: any) {
      fetchLogs.push(`Warning: Historical chart data retrieval failed. Custom fallback chart will be generated.`);
    }

    // Process financial statements
    const income = (quoteSummary.incomeStatementHistory?.incomeStatementHistory || []) as any[];
    const balance = (quoteSummary.balanceSheetHistory?.balanceSheetStatements || quoteSummary.balanceSheetHistory?.balanceSheetHistory || []) as any[];
    const cashflow = (quoteSummary.cashflowStatementHistory?.cashflowStatements || (quoteSummary.cashflowStatementHistory as any)?.cashflowStatementHistory || []) as any[];
    const detail = (quoteSummary.summaryDetail || {}) as any;
    const fin = (quoteSummary.financialData || {}) as any;
    const stats = (quoteSummary.defaultKeyStatistics || {}) as any;
    const price = (quoteSummary.price || {}) as any;

    const financialData = {
      name: price.longName || price.shortName || ticker,
      currentPrice: price.regularMarketPrice || detail.ask || detail.bid || fin.currentPrice,
      currency: price.currency || "USD",
      marketCap: price.marketCap || detail.marketCap,
      peRatio: detail.trailingPE || stats.trailingPE,
      forwardPeRatio: detail.forwardPE || stats.forwardPE,
      dividendYield: detail.dividendYield ? (detail.dividendYield * 100).toFixed(2) + "%" : "N/A",
      revenueGrowth: fin.revenueGrowth ? (fin.revenueGrowth * 100).toFixed(2) + "%" : "N/A",
      operatingMargin: fin.operatingMargins ? (fin.operatingMargins * 100).toFixed(2) + "%" : "N/A",
      debtToEquity: fin.debtToEquity || "N/A",
      currentRatio: fin.currentRatio || "N/A",
      returnOnEquity: fin.returnOnEquity ? (fin.returnOnEquity * 100).toFixed(2) + "%" : "N/A",
      chartData,
      statements: {
        income: income.slice(0, 3).map((s: any) => ({
          year: new Date(s.endDate).getFullYear(),
          revenue: s.totalRevenue || 0,
          netIncome: s.netIncome || 0,
          operatingIncome: s.operatingIncome || 0
        })),
        balance: balance.slice(0, 3).map((s: any) => ({
          year: new Date(s.endDate).getFullYear(),
          totalAssets: s.totalAssets || 0,
          totalLiabilities: s.totalLiabilities || 0,
          equity: (s.totalAssets || 0) - (s.totalLiabilities || 0)
        })),
        cashflow: cashflow.slice(0, 3).map((s: any) => ({
          year: new Date(s.endDate).getFullYear(),
          operatingCashFlow: s.totalCashFromOperatingActivities || 0,
          freeCashFlow: (s.totalCashFromOperatingActivities || 0) - Math.abs(s.capitalExpenditures || 0)
        }))
      }
    };

    return {
      financialData,
      logs: fetchLogs,
    };
  } catch (error: any) {
    fetchLogs.push(`Error fetching financial data: ${error.message || error}`);
    throw error;
  }
}

// Node 3: Fetch News and Perform Sentiment Analysis
async function fetchNewsNode(state: typeof AgentStateAnnotation.State) {
  const ticker = state.ticker;
  if (state.newsSentiment && state.newsSentiment.articles && state.newsSentiment.articles.length > 0) {
    return {
      newsSentiment: state.newsSentiment,
      logs: [`Using cached news sentiment analysis for ${ticker}.`]
    };
  }
  const newsLogs = [`Fetching latest news articles for ticker: ${ticker}`];

  try {
    const searchResult = await yahooFinance.search(ticker, { newsCount: 5 });
    const news = searchResult.news || [];
    
    if (news.length === 0) {
      newsLogs.push("No recent news found for this ticker.");
      return {
        newsSentiment: { sentiment: "NEUTRAL", score: 0.5, articles: [] },
        logs: newsLogs,
      };
    }
 
    newsLogs.push(`Found ${news.length} news articles. Initiating sentiment analysis via LLM...`);
 
    // Prepare prompt
    const articleSummaries = news.map((art: any, idx: number) => 
      `Article #${idx + 1}:\nTitle: ${art.title}\nPublisher: ${art.publisher}\nLink: ${art.link}\nSummary/Snippet: ${art.uuid || ""}`
    ).join("\n\n");
 
    const prompt = `You are a financial sentiment analysis model.
Analyze the following recent news articles about the ticker "${ticker}".
Assess the sentiment of each article as either "POSITIVE", "NEGATIVE", or "NEUTRAL".
Write a concise 1-sentence summary of the main news item and its impact on the stock.
 
Provide your output in valid JSON format ONLY. Do not write any markdown prose before or after the JSON.
The JSON must follow this exact structure:
{
  "overallSentiment": "POSITIVE" | "NEGATIVE" | "NEUTRAL",
  "sentimentScore": 0.0 to 1.0 (where 0.0 is extremely negative, 0.5 is neutral, 1.0 is extremely positive),
  "articles": [
    {
      "title": "Article Title",
      "publisher": "Publisher Name",
      "link": "Article Link",
      "sentiment": "POSITIVE" | "NEGATIVE" | "NEUTRAL",
      "impact": "1-sentence summary of impact on the stock"
    }
  ]
}
 
Articles list:
${articleSummaries}`;
 
    const { response, provider } = await invokeWithFallback(state, prompt, newsLogs);
    const parsedSentiment = parseJSON(response.content as string);
    newsLogs.push(`Sentiment analysis complete. Overall sentiment: ${parsedSentiment.overallSentiment} (Score: ${parsedSentiment.sentimentScore})`);

    // Ensure links are preserved
    if (parsedSentiment.articles && parsedSentiment.articles.length > 0) {
      parsedSentiment.articles = parsedSentiment.articles.map((item: any, idx: number) => ({
        ...item,
        link: news[idx]?.link || item.link
      }));
    }

    return {
      newsSentiment: parsedSentiment,
      logs: newsLogs,
      provider,
    };
  } catch (error: any) {
    newsLogs.push(`Error fetching/analyzing news: ${error.message || error}`);
    // Return graceful fallback rather than breaking the graph
    return {
      newsSentiment: {
        overallSentiment: "NEUTRAL",
        sentimentScore: 0.5,
        articles: []
      },
      logs: newsLogs
    };
  }
}

// Node 4: Fundamental and Qualitative Analysis
async function fundamentalAnalysisNode(state: typeof AgentStateAnnotation.State) {
  const ticker = state.ticker;
  const profile = state.profile;
  const analysisLogs = [`Performing fundamental & qualitative analysis tailored for a ${profile} investor profile...`];

  try {
    const finStr = JSON.stringify(state.financialData, null, 2);
    const newsStr = JSON.stringify(state.newsSentiment, null, 2);

    const prompt = `You are a senior equity research analyst. Conduct a thorough fundamental and qualitative investment analysis on "${state.financialData.name}" (${ticker}).
The target audience is an investor with a "${profile}" risk profile (Conservative, Growth, or Aggressive). Adjust your analysis focus accordingly:
- Conservative: Focus heavily on debt levels, balance sheet safety, dividend coverage, cash reserves, and downside risks.
- Growth: Focus heavily on revenue growth, market opportunity, margin expansion potential, and innovation.
- Aggressive: Focus on high-risk high-reward plays, valuation vs massive TAM, competitive moats, and catalysts.

Data Provided:
Financial Data:
${finStr}

News & Sentiment Analysis:
${newsStr}

Write a comprehensive, professional investment report in clean Markdown.
Structure it with the following sections (use H3 headings):
### Company Overview & Moat
Explain what they do, their market position, and the strength of their competitive moat.
### Financial Health & Growth
Analyze their balance sheet, margins, debt-to-equity ratio, return on equity, and revenue/net income trends over the last 3 years.
### Valuation & Price Target Analysis
Assess whether the stock is undervalued, fairly valued, or overvalued based on P/E ratios and growth metrics.
### Risks, Headwinds & Red Flags
List the major risks (macro, competitive, regulatory, internal debt/margins) that could derail this investment.
### Final Conclusion & Recommendation
Provide a balanced conclusion tailored for a ${profile} investor, clearly detailing:
- **Why to Invest**: The compelling strengths, catalysts, and upside potentials.
- **Why to Pass**: The potential dealbreakers, valuations risks, and systemic concerns.
Synthesize these opposing cases into a clear, analytical conclusion. Keep the tone professional, objective, and highly structured.`;

    const { response, provider } = await invokeWithFallback(state, prompt, analysisLogs);
    const analysisText = response.content as string;

    analysisLogs.push(`Analysis generation completed successfully.`);
    return {
      analysisText,
      logs: analysisLogs,
      provider,
    };
  } catch (error: any) {
    analysisLogs.push(`Error generating analysis: ${error.message || error}`);
    throw error;
  }
}

// Node 5: Investment Committee Decision Node
async function investmentCommitteeNode(state: typeof AgentStateAnnotation.State) {
  const ticker = state.ticker;
  const profile = state.profile;
  const decisionLogs = [`Assembling the Investment Committee to make the final decision...`];

  try {
    const finStr = JSON.stringify(state.financialData, null, 2);
    const analysis = state.analysisText;

    const prompt = `You are the Chairman of the Investment Committee. Your job is to review the Equity Research Analyst's report and key financials, and make a definitive decision: INVEST, PASS, or HOLD.
Consider the investor's risk profile: "${profile}" (Conservative, Growth, or Aggressive).

Financial Highlights:
- Ticker: ${ticker}
- Price: ${state.financialData.currentPrice} ${state.financialData.currency}
- Market Cap: ${state.financialData.marketCap}
- P/E: ${state.financialData.peRatio}
- Revenue Growth: ${state.financialData.revenueGrowth}
- Debt/Equity: ${state.financialData.debtToEquity}

Research Analysis:
${analysis}

Review the data critically. Decide:
- INVEST: High confidence that the stock will outperform and fits the risk profile.
- PASS: The risks outweigh the gains, valuation is too high, or it does not fit the risk profile.
- HOLD: Solid company, but valuation is fully stretched, or waiting for a better entry point / catalyst.

Return your decision in JSON format ONLY. Do not write any markdown prose before or after the JSON.
The JSON must follow this exact structure:
{
  "decision": "INVEST" | "PASS" | "HOLD",
  "reasoning": [
    "Bullet point 1 detailing core financial reason",
    "Bullet point 2 detailing risk/reward ratio justification",
    "Bullet point 3 detailing sentiment/market catalyst alignment",
    "Bullet point 4 detailing why it fits or violates the ${profile} investor profile"
  ],
  "confidenceScore": 0 to 100,
  "targetPrice": "Estimated 12-month target price (e.g. $185) or 'N/A'"
}
`;

    const { response, provider } = await invokeWithFallback(state, prompt, decisionLogs);
    const result = parseJSON(response.content as string);

    decisionLogs.push(`Decision made: ${result.decision} (Confidence: ${result.confidenceScore}%, Target Price: ${result.targetPrice})`);
    decisionLogs.push(`Research compiled successfully. Ready for display.`);

    return {
      decision: result.decision as "INVEST" | "PASS" | "HOLD",
      reasoning: result.reasoning.join("\n"),
      confidenceScore: result.confidenceScore,
      targetPrice: result.targetPrice,
      logs: decisionLogs,
      provider,
    };
  } catch (error: any) {
    decisionLogs.push(`Error in investment committee decision: ${error.message || error}`);
    throw error;
  }
}

// Compile LangGraph
const workflow = new StateGraph(AgentStateAnnotation)
  .addNode("tickerSearch", tickerSearchNode)
  .addNode("fetchFinancials", fetchFinancialsNode)
  .addNode("fetchNews", fetchNewsNode)
  .addNode("fundamentalAnalysis", fundamentalAnalysisNode)
  .addNode("investmentCommittee", investmentCommitteeNode)
  .addEdge(START, "tickerSearch")
  .addEdge("tickerSearch", "fetchFinancials")
  .addEdge("fetchFinancials", "fetchNews")
  .addEdge("fetchNews", "fundamentalAnalysis")
  .addEdge("fundamentalAnalysis", "investmentCommittee")
  .addEdge("investmentCommittee", END);

export const agentGraph = workflow.compile();
