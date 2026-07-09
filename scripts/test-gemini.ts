import fs from "fs";
import path from "path";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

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
    console.log("Loaded API Key.");
  }
} catch (e) {
  // Ignore
}

const models = [
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-2.5-flash",
  "gemini-1.5-pro",
  "gemini-2.5-pro",
  "gemini-pro"
];

async function testModels() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("No GEMINI_API_KEY found!");
    return;
  }

  for (const modelName of models) {
    console.log(`\nTesting model: ${modelName}`);
    try {
      const chat = new ChatGoogleGenerativeAI({
        model: modelName,
        apiKey: apiKey,
        temperature: 0.1
      });
      const res = await chat.invoke("Say 'Hello' and nothing else.");
      console.log(`Success! Response: "${res.content.toString().trim()}"`);
    } catch (e: any) {
      console.error(`Failed for ${modelName}:`, e.message || e);
    }
  }
}

testModels();
