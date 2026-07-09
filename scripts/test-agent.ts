import fs from "fs";
import path from "path";
import { agentGraph } from "../src/lib/agent/graph";

// Load .env.local manually
try {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf-8");
    envContent.split("\n").forEach((line) => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let value = match[2] || "";
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        process.env[key] = value.trim();
      }
    });
    console.log("Loaded environment variables from .env.local");
  }
} catch (e) {
  console.error("Error loading .env.local:", e);
}

async function run() {
  const companyQuery = process.argv[2] || "Apple";
  const profile = process.argv[3] || "Growth";

  console.log(`\n========================================`);
  console.log(`Starting Research Agent CLI Test`);
  console.log(`Company Query: "${companyQuery}"`);
  console.log(`Investor Profile: "${profile}"`);
  console.log(`========================================\n`);

  try {
    const input = {
      companyQuery,
      profile,
      logs: [],
    };

    console.log("Running agent graph...");
    const result = await agentGraph.invoke(input);

    console.log(`\n========================================`);
    console.log(`RESEARCH REPORT COMPLETE`);
    console.log(`========================================`);
    console.log(`Ticker: ${result.ticker}`);
    console.log(`Company Name: ${result.financialData?.name || "N/A"}`);
    console.log(`Current Price: ${result.financialData?.currentPrice} ${result.financialData?.currency}`);
    console.log(`Market Cap: ${result.financialData?.marketCap}`);
    console.log(`P/E Ratio: ${result.financialData?.peRatio}`);
    console.log(`Revenue Growth: ${result.financialData?.revenueGrowth}`);
    console.log(`Debt-to-Equity: ${result.financialData?.debtToEquity}`);
    console.log(`\n----------------------------------------`);
    console.log(`SENTIMENT SUMMARY`);
    console.log(`Overall: ${result.newsSentiment?.overallSentiment} (Score: ${result.newsSentiment?.sentimentScore})`);
    console.log(`----------------------------------------`);
    console.log(`\n----------------------------------------`);
    console.log(`DECISION COMMITTEE RECOMMENDATION`);
    console.log(`----------------------------------------`);
    console.log(`RECOMMENDATION: ${result.decision}`);
    console.log(`Confidence Score: ${result.confidenceScore}%`);
    console.log(`Target Price (12mo): ${result.targetPrice || "N/A"}`);
    console.log(`\nCommittee Reasoning:`);
    console.log(result.reasoning);
    console.log(`----------------------------------------\n`);
    
    console.log("Execution Logs:");
    result.logs.forEach((log: string, idx: number) => {
      console.log(`[Step ${idx + 1}] ${log}`);
    });

  } catch (error) {
    console.error("Agent execution failed:", error);
  }
}

run();
