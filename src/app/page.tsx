"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  TrendingUp, 
  Search, 
  Settings, 
  X, 
  Send, 
  Cpu, 
  AlertTriangle, 
  Briefcase, 
  DollarSign, 
  Clock, 
  MessageSquare, 
  CheckCircle2, 
  Info,
  ChevronRight,
  TrendingDown,
  Percent,
  Sun,
  Moon
} from "lucide-react";

interface NewsArticle {
  title: string;
  publisher: string;
  link: string;
  sentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL";
  impact: string;
}

interface ChartDataPoint {
  date: string;
  close: number;
  volume?: number;
}

interface FinancialData {
  name: string;
  currentPrice: number;
  currency: string;
  marketCap: number;
  peRatio: number | string;
  forwardPeRatio: number | string;
  dividendYield: string;
  revenueGrowth: string;
  operatingMargin: string;
  debtToEquity: number | string;
  currentRatio: number | string;
  returnOnEquity: string;
  chartData: ChartDataPoint[];
  statements: {
    income: any[];
    balance: any[];
    cashflow: any[];
  };
}

interface ReportResult {
  ticker: string;
  financialData: FinancialData;
  newsSentiment: {
    overallSentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL";
    sentimentScore: number;
    articles: NewsArticle[];
  };
  analysisText: string;
  decision: "INVEST" | "PASS" | "HOLD";
  reasoning: string;
  confidenceScore: number;
  targetPrice?: string;
  provider?: "gemini" | "openai" | "groq";
  logs?: string[];
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// Visual steps to simulate the LangGraph node execution
const SIMULATED_STEPS = [
  "Initializing research agent graph...",
  "Searching Yahoo Finance for company ticker...",
  "Resolving stock identifier and metadata...",
  "Fetching current quote summary and statistics...",
  "Retrieving 3-year historical financial statements...",
  "Fetching 12-month historical stock prices for trend charting...",
  "Retrieving latest news articles from search index...",
  "Invoking news analysis node for sentiment extraction...",
  "Starting fundamental analysis node...",
  "Evaluating balance sheet strengths and risk metrics...",
  "Synthesizing qualitative factors and headlines...",
  "Consulting the Investment Decision Committee...",
  "Finalizing decision, confidence score, and thesis..."
];

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [riskProfile, setRiskProfile] = useState("Growth");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Theme Toggle State
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  // Saved Analyses / Watchlist State
  const [savedReports, setSavedReports] = useState<ReportResult[]>([]);

  // Interactive Chart Hover State
  const [hoveredPoint, setHoveredPoint] = useState<ChartDataPoint | null>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);

  // Settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [selectedModel, setSelectedModel] = useState("gemini-2.5-flash");
  const [aiProvider, setAiProvider] = useState<"gemini" | "openai" | "groq">("gemini");

  // Agent Steps Logs
  const [activeStep, setActiveStep] = useState(-1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [logMessages, setLogMessages] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Result Report
  const [report, setReport] = useState<ReportResult | null>(null);
  const [activeTab, setActiveTab] = useState("report");

  // Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load settings, theme, and saved reports on mount
  useEffect(() => {
    const savedKey = localStorage.getItem("gemini_api_key");
    if (savedKey) {
      setApiKey(savedKey);
    }

    const savedTheme = localStorage.getItem("theme") as "dark" | "light" | null;
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.setAttribute("data-theme", savedTheme);
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
    }

    const savedReportsStr = localStorage.getItem("aegis_saved_reports");
    if (savedReportsStr) {
      try {
        setSavedReports(JSON.parse(savedReportsStr));
      } catch (e) {
        console.error("Failed to parse saved reports", e);
      }
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    localStorage.setItem("theme", nextTheme);
  };

  const loadSavedReport = (savedReport: ReportResult) => {
    setReport(savedReport);
    setSearchQuery(savedReport.ticker);
    setError(null);
    setLoading(false);
    setActiveStep(-1);
    setCompletedSteps([]);
    setLogMessages([]);
    setHoveredPoint(null);
    setHoverX(null);
    setActiveTab("report");
    setChatMessages([
      {
        role: "assistant",
        content: `Loaded cached research report for **${savedReport.financialData.name} (${savedReport.ticker})**. \n\nFeel free to ask me any questions about their income statement, debt levels, news sentiment, or future outlook!`
      }
    ]);
  };

  const deleteSavedReport = (ticker: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedReports(prev => {
      const updated = prev.filter(r => r.ticker !== ticker);
      localStorage.setItem("aegis_saved_reports", JSON.stringify(updated));
      return updated;
    });
  };

  const downloadReport = () => {
    if (!report) return;
    const ticker = report.ticker;
    const name = report.financialData.name;
    const decision = report.decision;
    const score = report.confidenceScore;
    const target = report.targetPrice || "N/A";
    const curr = report.financialData.currency;
    const price = report.financialData.currentPrice;

    const fileContent = `# AegisInvest AI Research Report: ${name} (${ticker})
Date of Report: ${new Date().toLocaleDateString()}
Investment Committee Decision: **${decision}** (Confidence: ${score}%, Target Price: ${target} ${curr})
Current Stock Price: ${price} ${curr}

## Committee Verdict & Thesis Highlights
${report.reasoning}

## Key Financial Metrics (3-Year Summary)
- Current Price: ${price} ${curr}
- Trailing P/E: ${report.financialData.peRatio}
- Forward P/E: ${report.financialData.forwardPeRatio}
- Revenue Growth: ${report.financialData.revenueGrowth}
- Operating Margin: ${report.financialData.operatingMargin}
- Debt to Equity: ${report.financialData.debtToEquity}
- Current Ratio: ${report.financialData.currentRatio}
- Return on Equity (ROE): ${report.financialData.returnOnEquity}

### Income Statement History:
| Year | Revenue | Net Income | Operating Income |
|---|---|---|---|
${report.financialData.statements.income.map((row: any) => `| ${row.year} | ${formatAmount(row.revenue)} | ${formatAmount(row.netIncome)} | ${formatAmount(row.operatingIncome)} |`).join("\n")}

### Cash Flow History:
| Year | Operating Cash Flow | Free Cash Flow |
|---|---|---|
${report.financialData.statements.cashflow.map((row: any) => `| ${row.year} | ${formatAmount(row.operatingCashFlow)} | ${formatAmount(row.freeCashFlow)} |`).join("\n")}

---

## Detailed Qualitative & Fundamental Analysis
${report.analysisText}

---
*Report generated automatically by AegisInvest AI.*`;

    const blob = new Blob([fileContent], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${ticker}_AegisInvest_Report.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Save API key to localStorage when changed
  const saveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem("gemini_api_key", key);
  };

  // Scroll to bottom of logs when updating
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logMessages, activeStep]);

  // Scroll to bottom of chat when updating
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError(null);

    // Check if we are searching the same stock as the active report
    const isSameStock = !!(report && (
      searchQuery.trim().toUpperCase() === report.ticker.toUpperCase() ||
      searchQuery.trim().toLowerCase() === report.financialData.name.toLowerCase()
    ));

    // Only clear report if it's a completely new stock query
    if (!isSameStock) {
      setReport(null);
      setChatMessages([]);
    }
    
    // Reset steps
    setActiveStep(0);
    setCompletedSteps([]);
    setLogMessages([SIMULATED_STEPS[0]]);

    // Start simulated progress steps
    const stepInterval = setInterval(() => {
      setActiveStep(prev => {
        if (prev < SIMULATED_STEPS.length - 1) {
          const nextStep = prev + 1;
          setCompletedSteps(comp => [...comp, prev]);
          setLogMessages(logs => [...logs, SIMULATED_STEPS[nextStep]]);
          return nextStep;
        } else {
          clearInterval(stepInterval);
          return prev;
        }
      });
    }, 2000);

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          companyQuery: searchQuery,
          profile: riskProfile,
          apiKey: apiKey || undefined,
          modelName: selectedModel,
          provider: aiProvider,
          // Send cached data if we are switching risk profiles for the same stock
          ticker: isSameStock ? report.ticker : undefined,
          financialData: isSameStock ? report.financialData : undefined,
          newsSentiment: isSameStock ? report.newsSentiment : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to retrieve analysis.");
      }

      // Fast-forward visual steps to end
      clearInterval(stepInterval);
      setCompletedSteps(Array.from({ length: SIMULATED_STEPS.length }, (_, i) => i));
      setActiveStep(SIMULATED_STEPS.length);
      
      // Load report
      setReport(data);
      setActiveTab("report");
      
      // Update saved analyses watchlist
      setSavedReports(prev => {
        const index = prev.findIndex(r => r.ticker === data.ticker);
        let updated;
        if (index > -1) {
          updated = [...prev];
          updated[index] = data;
        } else {
          updated = [data, ...prev];
        }
        localStorage.setItem("aegis_saved_reports", JSON.stringify(updated));
        return updated;
      });
      
      // Initialize chat context
      setChatMessages([
        {
          role: "assistant",
          content: `Hello! I have completed my research on **${data.financialData.name} (${data.ticker})** for a **${riskProfile}** investor. Based on my analysis, the committee decided to **${data.decision}**. \n\nFeel free to ask me any questions about their income statement, debt levels, news sentiment, or future outlook!`
        }
      ]);
    } catch (err: any) {
      clearInterval(stepInterval);
      setError(err.message || "An unexpected error occurred during research.");
      setActiveStep(-1);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading || !report) return;

    const userMsg = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setChatLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userMsg,
          history: chatMessages.slice(1), // omit the initial welcome message from LLM history context
          financialData: report.financialData,
          analysisText: report.analysisText,
          apiKey: apiKey || undefined,
          modelName: selectedModel,
          provider: report.provider || aiProvider,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to send chat message.");
      }

      setChatMessages(prev => [...prev, { role: "assistant", content: data.content }]);
    } catch (err: any) {
      setChatMessages(prev => [
        ...prev, 
        { role: "assistant", content: `⚠️ Error: ${err.message || "Could not reach the chatbot agent."}` }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Helper to format currency
  const formatAmount = (val: number | string | null | undefined) => {
    if (val === undefined || val === null) return "N/A";
    if (typeof val === "string") return val;
    if (val === 0) return "0";
    
    // Check if it is NaN
    const num = Number(val);
    if (Number.isNaN(num)) return "N/A";

    try {
      const absVal = Math.abs(num);
      if (absVal >= 1e12) return (num / 1e12).toFixed(2) + "T";
      if (absVal >= 1e9) return (num / 1e9).toFixed(2) + "B";
      if (absVal >= 1e6) return (num / 1e6).toFixed(2) + "M";
      return num.toLocaleString();
    } catch (e) {
      return String(val);
    }
  };

  // Render markdown helper (simple subset conversion for analysis output)
  const renderMarkdown = (text: string) => {
    if (!text) return null;
    return text.split("\n").map((line, idx) => {
      if (line.startsWith("### ")) {
        return <h3 key={idx}>{line.replace("### ", "")}</h3>;
      }
      if (line.startsWith("## ")) {
        return <h3 key={idx}>{line.replace("## ", "")}</h3>;
      }
      if (line.startsWith("- ") || line.startsWith("* ")) {
        return <li key={idx} style={{ marginLeft: "20px" }}>{line.substring(2)}</li>;
      }
      if (line.trim() === "") {
        return <div key={idx} style={{ height: "8px" }} />;
      }
      // Simple bold matching
      const boldRegex = /\*\*(.*?)\*\*/g;
      let match;
      if (boldRegex.test(line)) {
        const parts = line.split(/\*\*/g);
        return (
          <p key={idx}>
            {parts.map((part, pIdx) => pIdx % 2 === 1 ? <strong key={pIdx}>{part}</strong> : part)}
          </p>
        );
      }
      return <p key={idx}>{line}</p>;
    });
  };

  // SVG Chart Renderer
  const renderSVGChart = (chartData: ChartDataPoint[]) => {
    if (!chartData || chartData.length === 0) {
      // Fallback dummy chart if price history failed to load
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)' }}>
          Historical price chart data unavailable.
        </div>
      );
    }

    const width = 500;
    const height = 180;
    const padding = 20;

    const prices = chartData.map(d => d.close);
    const maxPrice = Math.max(...prices) * 1.05;
    const minPrice = Math.min(...prices) * 0.95;
    const priceDiff = maxPrice - minPrice || 1;

    const points = chartData.map((d, index) => {
      const x = padding + (index / (chartData.length - 1)) * (width - padding * 2);
      const y = height - padding - ((d.close - minPrice) / priceDiff) * (height - padding * 2);
      return { x, y, price: d.close, date: d.date };
    });

    const pathData = points.reduce((acc, p, i) => {
      return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, "");

    const areaData = `${pathData} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`;

    const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
      const svg = e.currentTarget;
      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const viewBoxX = (clientX / rect.width) * width;
      
      let closest = points[0];
      let minDistance = Math.abs(points[0].x - viewBoxX);
      
      for (let i = 1; i < points.length; i++) {
        const dist = Math.abs(points[i].x - viewBoxX);
        if (dist < minDistance) {
          minDistance = dist;
          closest = points[i];
        }
      }
      
      setHoveredPoint({ date: closest.date, close: closest.price });
      setHoverX(closest.x);
    };

    const handleMouseLeave = () => {
      setHoveredPoint(null);
      setHoverX(null);
    };

    // Find the Y value of the hovered point to render a cursor dot
    const hoveredPointY = hoverX !== null ? points.find(p => p.x === hoverX)?.y : null;

    return (
      <div style={{ position: "relative", width: "100%", height: "100%" }}>
        <svg 
          viewBox={`0 0 ${width} ${height}`} 
          className="svg-chart-container"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{ cursor: "crosshair" }}
        >
          <defs>
            <linearGradient id="chartGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="rgba(255,255,255,0.05)" strokeDasharray="3" />
          <line x1={padding} y1={height/2} x2={width - padding} y2={height/2} stroke="rgba(255,255,255,0.05)" strokeDasharray="3" />
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="rgba(255,255,255,0.1)" />

          {/* Gradient fill area */}
          <path d={areaData} fill="url(#chartGlow)" />

          {/* Line */}
          <path d={pathData} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

          {/* Reference points */}
          {points.map((p, idx) => (
            <g key={idx} className="chart-dot-group">
              <circle cx={p.x} cy={p.y} r="3" fill="var(--bg-primary)" stroke="var(--accent)" strokeWidth="1.5" />
              <text x={p.x} y={height - 2} textAnchor="middle" fill="var(--text-secondary)" fontSize="8px">
                {p.date}
              </text>
            </g>
          ))}

          {/* Hover Crosshair / Line and Glowing Dot */}
          {hoverX !== null && hoveredPointY !== null && (
            <>
              <line 
                x1={hoverX} 
                y1={padding} 
                x2={hoverX} 
                y2={height - padding} 
                stroke="var(--accent)" 
                strokeWidth="1.5" 
                strokeDasharray="3" 
              />
              <circle 
                cx={hoverX} 
                cy={hoveredPointY} 
                r="6" 
                fill="var(--accent)" 
                stroke="#fff" 
                strokeWidth="2" 
                style={{ filter: "drop-shadow(0 0 4px var(--accent))" }}
              />
            </>
          )}

          {/* Min/Max value displays */}
          <text x={width - padding} y={padding + 10} textAnchor="end" fill="var(--text-secondary)" fontSize="10px">
            High: {report?.financialData.currency === "USD" ? "$" : ""}{maxPrice.toFixed(2)}
          </text>
          <text x={width - padding} y={height - padding - 4} textAnchor="end" fill="var(--text-secondary)" fontSize="10px">
            Low: {report?.financialData.currency === "USD" ? "$" : ""}{minPrice.toFixed(2)}
          </text>
        </svg>

        {/* Floating Tooltip inside the chart-card container */}
        {hoveredPoint && (
          <div className="chart-tooltip-bubble">
            <div className="tooltip-date">{hoveredPoint.date}</div>
            <div className="tooltip-price">
              {report?.financialData.currency === "USD" ? "$" : ""}{hoveredPoint.close.toFixed(2)}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Navigation */}
      <header className="navbar">
        <div className="nav-brand">
          <TrendingUp size={28} />
          <span>AegisInvest AI</span>
        </div>
        <div className="nav-actions">
          <button className="theme-toggle-btn" onClick={toggleTheme} aria-label="Toggle Theme">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="btn-secondary" onClick={() => setSettingsOpen(true)}>
            <Settings size={18} />
            <span>Settings</span>
          </button>
        </div>
      </header>

      <main className="main-container">
        {/* Search header panel */}
        <div className="glass-card">
          <form onSubmit={handleSearch} className="search-bar-container">
            <div className="search-input-wrapper">
              <Search size={20} />
              <input
                type="text"
                placeholder="Enter stock name or symbol (e.g. Apple, NVDA, Tesla, Microsoft)..."
                className="search-input"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                disabled={loading}
              />
            </div>
            
            <select
              className="profile-select"
              value={riskProfile}
              onChange={e => setRiskProfile(e.target.value)}
              disabled={loading}
            >
              <option value="Conservative">🛡️ Conservative (Value & Safety)</option>
              <option value="Growth">📈 Growth (Growth & Moats)</option>
              <option value="Aggressive">🚀 Aggressive (High Risk/High TAM)</option>
            </select>

            <select
              className="profile-select"
              value={aiProvider}
              onChange={e => setAiProvider(e.target.value as "gemini" | "openai" | "groq")}
              disabled={loading}
              style={{ minWidth: "120px" }}
            >
              <option value="gemini">✨ Gemini</option>
              <option value="groq">⚡ Groq (Llama 3)</option>
              <option value="openai">🤖 OpenAI</option>
            </select>

            <button type="submit" className="btn-primary" disabled={loading}>
              <Cpu size={18} />
              <span>{loading ? "Analyzing..." : "Analyze"}</span>
            </button>
          </form>
        </div>

        {/* Dashboard contents */}
        <div className="dashboard-grid">
          
          {/* Left panel column containing console and saved watchlist */}
          <div className="left-panel-column" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            
            {/* Left panel: Log console and status tracker */}
            <div className="glass-card" style={{ height: "fit-content" }}>
              <div className="console-title">
                <Cpu size={18} style={{ color: "var(--accent)" }} />
                <span>LangGraph Execution Stream</span>
              </div>

              {loading || activeStep >= 0 ? (
                <div className="console-steps">
                  {SIMULATED_STEPS.map((step, idx) => {
                    const isActive = idx === activeStep;
                    const isCompleted = completedSteps.includes(idx);
                    return (
                      <div 
                        key={idx} 
                        className={`step-item ${isActive ? "active" : ""} ${isCompleted ? "completed" : ""}`}
                      >
                        <div className="step-indicator">
                          {isCompleted && (
                            <CheckCircle2 size={12} style={{ color: "#fff" }} />
                          )}
                        </div>
                        <div className="step-content">{step}</div>
                      </div>
                    );
                  })}
                  <div ref={logsEndRef} />
                </div>
              ) : report ? (
                <div className="console-steps">
                  {report.logs && report.logs.map((log, idx) => {
                    const isWarning = log.includes("⚠️");
                    const isError = log.includes("❌");
                    return (
                      <div key={idx} className="step-item completed">
                        <div 
                          className="step-indicator" 
                          style={{ 
                            background: isError ? "var(--color-pass)" : isWarning ? "var(--color-hold)" : "var(--color-invest)",
                            borderColor: isError ? "var(--color-pass)" : isWarning ? "var(--color-hold)" : "var(--color-invest)" 
                          }}
                        >
                          {isWarning ? (
                            <AlertTriangle size={10} style={{ color: "#fff" }} />
                          ) : isError ? (
                            <X size={10} style={{ color: "#fff" }} />
                          ) : (
                            <CheckCircle2 size={12} style={{ color: "#fff" }} />
                          )}
                        </div>
                        <div 
                          className="step-content" 
                          style={{ 
                            color: isError ? "var(--color-pass)" : isWarning ? "var(--color-hold)" : "var(--text-primary)"
                          }}
                        >
                          {log}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem", textAlign: "center", padding: "10px 0" }}>
                  Enter a company name above and click "Analyze" to stream the agentic node executions.
                </div>
              )}
            </div>

            {/* Watchlist / Saved reports card */}
            <div className="glass-card watchlist-card">
              <div className="console-title" style={{ marginBottom: "16px", paddingBottom: "12px" }}>
                <Briefcase size={18} style={{ color: "var(--accent)" }} />
                <span>Saved Analyses</span>
              </div>
              
              {savedReports.length > 0 ? (
                <div className="watchlist-list">
                  {savedReports.map((item, idx) => (
                    <div 
                      key={item.ticker + idx} 
                      className={`watchlist-item ${report?.ticker === item.ticker ? "active" : ""}`}
                      onClick={() => loadSavedReport(item)}
                    >
                      <div className="watchlist-info">
                        <div className="watchlist-ticker-row">
                          <span className="watchlist-ticker">{item.ticker}</span>
                          <span className={`watchlist-decision-badge ${item.decision.toLowerCase()}`}>
                            {item.decision}
                          </span>
                        </div>
                        <div className="watchlist-name">{item.financialData.name}</div>
                      </div>
                      <button 
                        className="watchlist-delete-btn" 
                        onClick={(e) => deleteSavedReport(item.ticker, e)}
                        title="Delete from Watchlist"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem", textAlign: "center", padding: "15px 0" }}>
                  No saved reports yet. Run an analysis to cache results here.
                </div>
              )}
            </div>

          </div>

          {/* Right panel: Main Results Display */}
          <div className="report-main-panel">
            {error && (
              <div className="glass-card" style={{ borderLeft: "4px solid var(--color-pass)", display: "flex", gap: "16px", alignItems: "flex-start" }}>
                <AlertTriangle size={24} style={{ color: "var(--color-pass)" }} />
                <div>
                  <h4 style={{ color: "var(--color-pass)", marginBottom: "4px", fontWeight: "700" }}>Analysis Failed</h4>
                  <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>{error}</p>
                </div>
              </div>
            )}

            {/* Skeletons while loading */}
            {loading && !report && (
              <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div className="glass-card loading-shimmer">
                  <div className="skeleton-title loading-shimmer" />
                  <div className="skeleton-text loading-shimmer" style={{ width: "80%" }} />
                  <div className="skeleton-text loading-shimmer" style={{ width: "90%" }} />
                  <div className="skeleton-text loading-shimmer" style={{ width: "60%" }} />
                </div>
                <div className="glass-card loading-shimmer" style={{ height: "200px" }} />
              </div>
            )}

            {/* Welcome intro when idle */}
            {!loading && !report && !error && (
              <div className="intro-container">
                <div className="intro-badge">Next-Gen Equity Agent</div>
                <h2 className="intro-title">Automate Your Investment Research</h2>
                <p className="intro-subtitle">
                  Powered by a LangGraph multi-agent workflow. The agent resolves tickers, scrapes real-time balance sheets, analyzes recent market headlines, runs valuation models, and makes definitive Invest/Pass decisions tailored to your exact risk profile.
                </p>

                <div className="feature-cards-grid">
                  <div className="feature-card">
                    <Briefcase size={24} />
                    <h4>Fundamental Scraper</h4>
                    <p>Fetches real cash flows, operating margins, P/E ratios, and debt schedules directly from Yahoo Finance.</p>
                  </div>
                  <div className="feature-card">
                    <TrendingUp size={24} />
                    <h4>Sentiment Indexer</h4>
                    <p>Scrapes recent articles and uses Google Gemini to score overall sentiment from negative to positive.</p>
                  </div>
                  <div className="feature-card">
                    <Cpu size={24} />
                    <h4>Committee Decision</h4>
                    <p>Uses LangGraph state annotations to synthesize qualitative & quantitative data into a final recommendation.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Main Report Results Display */}
            {report && !loading && (
              <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
                
                {/* 1. Verdict Banner */}
                <div className={`glass-card invest-glow-bg`}>
                  <div className="report-header">
                    <div className="company-title-section">
                      <h2>{report.financialData.name}</h2>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "4px" }}>
                        <span className="company-ticker">{report.ticker}</span>
                        <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                          Currency: {report.financialData.currency}
                        </span>
                      </div>
                    </div>

                    <div className={`decision-badge ${report.decision.toLowerCase()}`}>
                      {report.decision === "INVEST" && <TrendingUp size={22} />}
                      {report.decision === "PASS" && <TrendingDown size={22} />}
                      {report.decision === "HOLD" && <Clock size={22} />}
                      <span>{report.decision}</span>
                    </div>
                  </div>

                  {/* High level figures summary */}
                  <div className="metrics-summary-grid">
                    <div className="metric-card">
                      <div className="metric-label">Confidence Score</div>
                      <div className="metric-value" style={{ color: "var(--accent)" }}>
                        {report.confidenceScore}%
                      </div>
                    </div>
                    <div className="metric-card">
                      <div className="metric-label">Current Price</div>
                      <div className="metric-value">
                        {report.financialData.currency === "USD" ? "$" : ""}{report.financialData.currentPrice}
                      </div>
                    </div>
                    <div className="metric-card">
                      <div className="metric-label">12-Mo Target Price</div>
                      <div className="metric-value" style={{ color: report.decision === "INVEST" ? "var(--color-invest)" : "inherit" }}>
                        {report.targetPrice || "N/A"}
                      </div>
                    </div>
                    <div className="metric-card">
                      <div className="metric-label">Risk Profile Target</div>
                      <div className="metric-value" style={{ fontSize: "1.2rem", paddingTop: "4px" }}>
                        {riskProfile}
                      </div>
                    </div>
                  </div>

                  {/* Core decision bullet points */}
                  <div style={{ background: "rgba(255,255,255,0.02)", padding: "16px 20px", borderRadius: "8px", borderLeft: "3px solid var(--accent)" }}>
                    <h4 style={{ fontSize: "0.95rem", fontWeight: "700", marginBottom: "8px" }}>Committee Thesis Highlights:</h4>
                    <ul style={{ fontSize: "0.9rem", color: "var(--text-secondary)", listStyleType: "square", paddingLeft: "16px" }}>
                      {report.reasoning.split("\n").map((pt, idx) => (
                        <li key={idx} style={{ marginBottom: "6px" }}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 2. Visual Charts & Financials Grid */}
                <div className="visuals-section">
                  {/* Historical stock chart */}
                  <div className="glass-card chart-card">
                    <div className="chart-header">
                      <h4 style={{ fontSize: "1rem" }}>Stock Price Trend (12-Months)</h4>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Monthly Close ({report.financialData.currency})</span>
                    </div>
                    <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
                      {renderSVGChart(report.financialData.chartData)}
                    </div>
                  </div>

                  {/* Financial Statements summaries */}
                  <div className="glass-card table-card">
                    <h4 style={{ fontSize: "1rem", marginBottom: "16px" }}>Financial Performance (3-Year Summary)</h4>
                    <table className="financial-table">
                      <thead>
                        <tr>
                          <th>Year</th>
                          <th>Revenue</th>
                          <th>Net Income</th>
                          <th>Free Cash Flow</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.financialData.statements.income.map((incomeRow, idx) => {
                          const cfRow = report.financialData.statements.cashflow[idx] || { freeCashFlow: 0 };
                          return (
                            <tr key={idx}>
                              <td style={{ fontWeight: "600" }}>{incomeRow.year}</td>
                              <td style={{ color: "var(--text-primary)" }}>
                                {report.financialData.currency === "USD" ? "$" : ""}{formatAmount(incomeRow.revenue)}
                              </td>
                              <td style={{ color: incomeRow.netIncome >= 0 ? "var(--color-invest)" : "var(--color-pass)" }}>
                                {incomeRow.netIncome < 0 ? "-" : ""}
                                {report.financialData.currency === "USD" ? "$" : ""}
                                {formatAmount(Math.abs(incomeRow.netIncome))}
                              </td>
                              <td style={{ color: cfRow.freeCashFlow >= 0 ? "var(--color-invest)" : "var(--color-pass)" }}>
                                {cfRow.freeCashFlow < 0 ? "-" : ""}
                                {report.financialData.currency === "USD" ? "$" : ""}
                                {formatAmount(Math.abs(cfRow.freeCashFlow))}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    
                    {/* Extra financials metadata */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "16px", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      <div>Market Capitalization: <strong style={{ color: "#fff" }}>{formatAmount(report.financialData.marketCap)}</strong></div>
                      <div>Trailing P/E Ratio: <strong style={{ color: "#fff" }}>{report.financialData.peRatio}</strong></div>
                      <div>Debt-to-Equity Ratio: <strong style={{ color: "#fff" }}>{report.financialData.debtToEquity}</strong></div>
                      <div>Revenue Growth (YoY): <strong style={{ color: "#fff" }}>{report.financialData.revenueGrowth}</strong></div>
                    </div>
                  </div>
                </div>

                {/* 3. Detailed Tabs Section (Report, Sentiment, Chat) */}
                <div className="glass-card">
                  <div className="tabs-header">
                    <button 
                      className={`tab-btn ${activeTab === "report" ? "active" : ""}`}
                      onClick={() => setActiveTab("report")}
                    >
                      Equity Analyst Report
                    </button>
                    <button 
                      className={`tab-btn ${activeTab === "sentiment" ? "active" : ""}`}
                      onClick={() => setActiveTab("sentiment")}
                    >
                      Sentiment Radar
                    </button>
                    <button 
                      className={`tab-btn ${activeTab === "chat" ? "active" : ""}`}
                      onClick={() => setActiveTab("chat")}
                    >
                      Follow-up Agent Chat
                    </button>

                    <div style={{ flex: 1 }} />

                    <button 
                      className="btn-secondary btn-export-report" 
                      onClick={downloadReport} 
                      style={{ padding: "6px 12px", fontSize: "0.85rem", height: "fit-content", alignSelf: "center" }}
                    >
                      <span>Download Report</span>
                    </button>
                  </div>

                  {/* Tab 1: Analyst Report */}
                  {activeTab === "report" && (
                    <div className="tab-content">
                      {renderMarkdown(report.analysisText)}
                    </div>
                  )}

                  {/* Tab 2: Sentiment Radar */}
                  {activeTab === "sentiment" && (
                    <div className="tab-content">
                      
                      {/* Sentiment Dashboard Grid */}
                      <div className="sentiment-dashboard-grid">
                        
                        {/* Gauge Dial Card */}
                        <div className="sentiment-gauge-card">
                          <h4 className="sentiment-section-title">Overall Sentiment Gauge</h4>
                          <div className="gauge-svg-wrapper">
                            <svg width="250" height="135" viewBox="0 0 250 135">
                              <defs>
                                <linearGradient id="gauge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                  <stop offset="0%" stopColor="var(--color-pass)" />
                                  <stop offset="50%" stopColor="var(--color-hold)" />
                                  <stop offset="100%" stopColor="var(--color-invest)" />
                                </linearGradient>
                              </defs>
                              {/* Background arc */}
                              <path d="M 30 115 A 95 95 0 0 1 220 115" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="16" strokeLinecap="round" />
                              {/* Colored arc */}
                              <path d="M 30 115 A 95 95 0 0 1 220 115" fill="none" stroke="url(#gauge-gradient)" strokeWidth="12" strokeLinecap="round" />
                              
                              {/* Needle */}
                              <g transform={`rotate(${report.newsSentiment.sentimentScore * 180 - 180}, 125, 115)`} style={{ transition: "transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
                                <polygon points="121,115 125,20 129,115" fill="var(--text-primary)" />
                                <circle cx="125" cy="115" r="5" fill="var(--bg-primary)" stroke="var(--text-primary)" strokeWidth="2" />
                              </g>
                              
                              {/* Labels */}
                              <text x="35" y="130" fill="var(--color-pass)" fontSize="9" textAnchor="middle" fontWeight="bold">BEARISH</text>
                              <text x="125" y="130" fill="var(--color-hold)" fontSize="9" textAnchor="middle" fontWeight="bold">NEUTRAL</text>
                              <text x="215" y="130" fill="var(--color-invest)" fontSize="9" textAnchor="middle" fontWeight="bold">BULLISH</text>
                            </svg>
                          </div>
                          
                          <div className="gauge-readout-wrapper">
                            <div className={`gauge-readout-text ${report.newsSentiment.overallSentiment.toLowerCase()}`}>
                              {report.newsSentiment.overallSentiment}
                            </div>
                            <div className="gauge-score-subtext">
                              Score: {report.newsSentiment.sentimentScore.toFixed(2)} / 1.00
                            </div>
                          </div>
                        </div>

                        {/* Breakdown progress stats card */}
                        <div className="sentiment-stats-card">
                          <h4 className="sentiment-section-title">Headline Breakdown</h4>
                          {(() => {
                            const articles = report.newsSentiment.articles || [];
                            const posCount = articles.filter((a: any) => a.sentiment === "POSITIVE").length;
                            const negCount = articles.filter((a: any) => a.sentiment === "NEGATIVE").length;
                            const neuCount = articles.filter((a: any) => a.sentiment === "NEUTRAL").length;
                            const total = articles.length || 1;

                            return (
                              <div className="sentiment-stats-bars">
                                <div className="bar-row">
                                  <div className="bar-labels">
                                    <span style={{ color: "var(--color-invest)", fontWeight: "600" }}>Positive ({posCount})</span>
                                    <span>{Math.round((posCount / total) * 100)}%</span>
                                  </div>
                                  <div className="bar-track">
                                    <div className="bar-fill positive" style={{ width: `${(posCount / total) * 100}%` }} />
                                  </div>
                                </div>
                                <div className="bar-row">
                                  <div className="bar-labels">
                                    <span style={{ color: "var(--color-hold)", fontWeight: "600" }}>Neutral ({neuCount})</span>
                                    <span>{Math.round((neuCount / total) * 100)}%</span>
                                  </div>
                                  <div className="bar-track">
                                    <div className="bar-fill neutral" style={{ width: `${(neuCount / total) * 100}%` }} />
                                  </div>
                                </div>
                                <div className="bar-row">
                                  <div className="bar-labels">
                                    <span style={{ color: "var(--color-pass)", fontWeight: "600" }}>Negative ({negCount})</span>
                                    <span>{Math.round((negCount / total) * 100)}%</span>
                                  </div>
                                  <div className="bar-track">
                                    <div className="bar-fill negative" style={{ width: `${(negCount / total) * 100}%` }} />
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                      </div>

                      {/* Headline articles details list */}
                      <div className="sentiment-row">
                        {report.newsSentiment.articles.length > 0 ? (
                          report.newsSentiment.articles.map((art, idx) => (
                            <div key={idx} className="news-card">
                              <div className="news-header">
                                <a 
                                  href={art.link} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="news-title"
                                >
                                  {art.title}
                                </a>
                                <span className={`news-sentiment-badge ${art.sentiment.toLowerCase()}`}>
                                  {art.sentiment}
                                </span>
                              </div>
                              <div className="news-meta">Publisher: {art.publisher}</div>
                              <div className="news-impact">
                                <strong>Agent Assessment:</strong> {art.impact}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div style={{ color: "var(--text-secondary)", fontSize: "0.9rem", textAlign: "center", padding: "20px 0" }}>
                            No detailed article sentiment evaluations available.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Tab 3: Contextual Chat assistant */}
                  {activeTab === "chat" && (
                    <div className="chat-container-panel">
                      <div className="chat-header">
                        <MessageSquare size={16} />
                        <span className="chat-header-title">Analyst Chatbot</span>
                        <div style={{ flex: 1 }} />
                        <span className="chat-header-status">Online</span>
                      </div>

                      <div className="chat-messages">
                        {chatMessages.map((msg, idx) => (
                          <div key={idx} className={`chat-bubble ${msg.role}`}>
                            {msg.role === "user" ? (
                              msg.content
                            ) : (
                              <div style={{ whiteSpace: "pre-wrap" }}>
                                {msg.content}
                              </div>
                            )}
                          </div>
                        ))}
                        {chatLoading && (
                          <div className="chat-bubble assistant" style={{ display: "flex", gap: "4px", padding: "12px 20px" }}>
                            <span className="loading-shimmer" style={{ width: "8px", height: "8px", borderRadius: "50%" }} />
                            <span className="loading-shimmer" style={{ width: "8px", height: "8px", borderRadius: "50%", animationDelay: "0.2s" }} />
                            <span className="loading-shimmer" style={{ width: "8px", height: "8px", borderRadius: "50%", animationDelay: "0.4s" }} />
                          </div>
                        )}
                        <div ref={chatEndRef} />
                      </div>

                      <form onSubmit={handleSendMessage} className="chat-input-area">
                        <input
                          type="text"
                          placeholder={`Ask me anything about ${report.financialData.name}...`}
                          className="chat-text-input"
                          value={chatInput}
                          onChange={e => setChatInput(e.target.value)}
                          disabled={chatLoading}
                        />
                        <button type="submit" className="chat-send-btn" disabled={chatLoading}>
                          <Send size={16} />
                        </button>
                      </form>
                    </div>
                  )}

                </div>

              </div>
            )}
          </div>

        </div>
      </main>

      {/* Settings Drawer Overlay */}
      {settingsOpen && (
        <div className="settings-overlay" onClick={() => setSettingsOpen(false)}>
          <div className="settings-drawer" onClick={e => e.stopPropagation()}>
            <div className="settings-header">
              <h3>Agent Credentials & Settings</h3>
              <button className="close-btn" onClick={() => setSettingsOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="settings-body">
              <div className="form-group">
                <label>Gemini API Key</label>
                <input
                  type="password"
                  placeholder="Paste your Gemini API Key here..."
                  value={apiKey}
                  onChange={e => saveApiKey(e.target.value)}
                />
                <span className="form-help">
                  If left blank, the agent will fallback to the server-configured environment variable. This key is saved in your browser's local storage.
                </span>
              </div>

              <div className="form-group">
                <label>Gemini LLM Model</label>
                <select 
                  value={selectedModel}
                  onChange={e => setSelectedModel(e.target.value)}
                >
                  <option value="gemini-2.5-flash">gemini-2.5-flash (Fast & Accurate)</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro (Deep Reasoning - Premium tier)</option>
                </select>
                <span className="form-help">
                  Note: gemini-2.5-flash is fully tested and supported by the free tier quota.
                </span>
              </div>
            </div>

            <div className="settings-footer">
              <button className="btn-primary" onClick={() => setSettingsOpen(false)}>
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Brand SVG linear gradient declaration */}
      <svg style={{ width: 0, height: 0, position: "absolute" }}>
        <linearGradient id="brand-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </svg>
    </>
  );
}
