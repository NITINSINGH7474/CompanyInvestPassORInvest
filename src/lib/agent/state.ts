import { Annotation } from "@langchain/langgraph";

export interface AgentState {
  companyQuery: string;
  ticker: string;
  profile: string; // "Conservative" | "Growth" | "Aggressive"
  apiKey?: string;
  modelName?: string;
  provider?: "gemini" | "openai" | "groq";
  financialData?: any;
  newsSentiment?: any;
  analysisText?: string;
  decision?: "INVEST" | "PASS" | "HOLD";
  reasoning?: string;
  confidenceScore?: number;
  targetPrice?: string;
  logs: string[];
}

export const AgentStateAnnotation = Annotation.Root({
  companyQuery: Annotation<string>(),
  ticker: Annotation<string>(),
  profile: Annotation<string>(),
  apiKey: Annotation<string>(),
  modelName: Annotation<string>(),
  provider: Annotation<string>(),
  financialData: Annotation<any>(),
  newsSentiment: Annotation<any>(),
  analysisText: Annotation<string>(),
  decision: Annotation<"INVEST" | "PASS" | "HOLD">(),
  reasoning: Annotation<string>(),
  confidenceScore: Annotation<number>(),
  targetPrice: Annotation<string>(),
  logs: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
});
