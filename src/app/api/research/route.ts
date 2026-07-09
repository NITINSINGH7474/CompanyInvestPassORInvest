import { NextResponse } from "next/server";
import { agentGraph } from "@/lib/agent/graph";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { companyQuery, profile = "Growth", apiKey, modelName, ticker, financialData, newsSentiment, provider = "gemini" } = body;

    if (!companyQuery || typeof companyQuery !== "string") {
      return NextResponse.json(
        { error: "Company query is required and must be a string." },
        { status: 400 }
      );
    }

    const graphInput = {
      companyQuery,
      profile,
      apiKey: apiKey || undefined,
      modelName: modelName || undefined,
      provider: provider || "gemini",
      ticker: ticker || undefined,
      financialData: financialData || undefined,
      newsSentiment: newsSentiment || undefined,
      logs: [],
    };

    // Invoke the LangGraph workflow
    const result = await agentGraph.invoke(graphInput);

    return NextResponse.json({
      ticker: result.ticker,
      financialData: result.financialData,
      newsSentiment: result.newsSentiment,
      analysisText: result.analysisText,
      decision: result.decision,
      reasoning: result.reasoning,
      confidenceScore: result.confidenceScore,
      logs: result.logs,
      provider: result.provider || provider, // Return the final provider used (in case fallback occurred)
    });
  } catch (error: any) {
    console.error("Error in investment research API route:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred during research." },
      { status: 500 }
    );
  }
}
