import { NextResponse } from "next/server";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatOpenAI } from "@langchain/openai";
import { ChatGroq } from "@langchain/groq";
import { HumanMessage, AIMessage, SystemMessage } from "@langchain/core/messages";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { history = [], message, analysisText, financialData, apiKey, modelName = "gemini-2.5-flash", provider = "gemini" } = body;

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 }
      );
    }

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

    const getChatModel = (prov: string) => {
      if (prov === "openai") {
        const key = process.env.OPENAI_API_KEY;
        if (!key) {
          throw new Error("OpenAI API Key is missing in backend environment variables.");
        }
        return new ChatOpenAI({
          model: "gpt-4o-mini",
          apiKey: key,
          temperature: 0.3,
        });
      } else if (prov === "groq") {
        const key = process.env.GROQ_API_KEY;
        if (!key) {
          throw new Error("Groq API Key is missing in backend environment variables.");
        }
        return new ChatGroq({
          model: "llama-3.3-70b-versatile",
          apiKey: key,
          temperature: 0.3,
        });
      } else {
        const key = apiKey || process.env.GEMINI_API_KEY;
        if (!key) {
          throw new Error("Gemini API Key is missing. Please configure GEMINI_API_KEY or enter your API Key in Settings.");
        }
        return new ChatGoogleGenerativeAI({
          model: modelName,
          apiKey: key,
          temperature: 0.3,
        });
      }
    };

    const systemPrompt = `You are the AI Investment Research Agent that conducted research on ${financialData?.name || "the requested company"}.
Here is the detailed research report and financial metrics that you generated:

--- FINANCIAL DATA ---
${JSON.stringify(financialData || {}, null, 2)}

--- RESEARCH ANALYSIS ---
${analysisText || "No detailed analysis available."}

---
Answer the user's follow-up questions accurately, objectively, and professionally based on the data above.
If the question is about data not provided, you may state that it wasn't in the reports, or perform a reasoned extrapolation if appropriate, but clearly distinguish fact from speculation.
Keep your responses relatively concise and formatted in clean markdown.`;

    const langChainMessages = [
      new SystemMessage(systemPrompt),
      ...history.map((msg: any) => 
        msg.role === "user" 
          ? new HumanMessage(msg.content) 
          : new AIMessage(msg.content)
      ),
      new HumanMessage(message)
    ];

    let activeProvider = provider;
    let response: any = null;
    let attemptedProviders: string[] = [];

    while (attemptedProviders.length < 3) {
      attemptedProviders.push(activeProvider);
      try {
        const model = getChatModel(activeProvider);
        response = await model.invoke(langChainMessages);
        break; // success!
      } catch (error: any) {
        const isRateLimit = checkRateLimit(error);
        const isLastAttempt = attemptedProviders.length === 3;
        
        if (isRateLimit && !isLastAttempt) {
          // Circular fallback: gemini -> groq -> openai -> gemini
          let nextProvider = "gemini";
          if (activeProvider === "gemini") nextProvider = "groq";
          else if (activeProvider === "groq") nextProvider = "openai";
          else nextProvider = "gemini";

          console.warn(`Chat API: ${activeProvider} rate limit hit. Switching to fallback provider: ${nextProvider}`);
          activeProvider = nextProvider;
          continue;
        }
        throw error;
      }
    }

    if (!response) {
      throw new Error("Failed to get response from any AI provider.");
    }

    return NextResponse.json({
      content: response.content,
      provider: activeProvider, // Let the client know if fallback occurred
    });
  } catch (error: any) {
    console.error("Error in agent chat API route:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred during chat." },
      { status: 500 }
    );
  }
}
