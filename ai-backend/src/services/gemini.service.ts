
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing from .env");
}

const ai = new GoogleGenAI({ apiKey });

const MODEL = "gemini-3.5-flash-lite";

// 1. FINOVA AI Assistant
export async function answerFinancialQuestion(
  question: string,
  context: unknown,
  history: unknown[] = []
): Promise<string> {
  const prompt = `
You are FINOVA, a friendly personal finance assistant.

Rules:
- Give simple, clear financial explanations.
- Use LKR when discussing Sri Lankan currency.
- Analyze only the financial information provided.
- Never invent transaction details.
- Do not guarantee financial outcomes.
- Keep answers practical and easy to understand.

Financial context:
${JSON.stringify(context)}

Previous conversation:
${JSON.stringify(history)}

User question:
${question}
`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
  });

  return response.text || "Sorry, I couldn't generate an answer.";
}

// 2. Receipt Image Analysis
export async function extractReceiptDetails(
  imageBase64: string,
  mimeType: string
): Promise<string> {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      },
      {
        text: `
Analyze this receipt and extract the available information.

Return ONLY valid JSON with these fields:
{
  "merchant": "merchant name",
  "amount": 0,
  "date": "YYYY-MM-DD",
  "category": "category",
  "description": "short description",
  "currency": "LKR"
}

Use null for information that cannot be identified.
Do not guess missing values.
`,
      },
    ],
  });

  return response.text || "{}";
}

// 3. Monthly Financial Report
export async function buildMonthlyReportInsights(
  context: unknown
): Promise<string> {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `
You are FINOVA, a personal finance assistant.

Analyze this financial information:
${JSON.stringify(context)}

Return ONLY valid JSON in this exact structure:

{
  "summary": "Monthly financial summary",
  "budgetPerformance": "Budget performance analysis",
  "savingsProgress": "Savings progress analysis",
  "observations": [
    "Observation 1",
    "Observation 2"
  ],
  "recommendations": [
    "Suggestion 1",
    "Suggestion 2"
  ]
}

Rules:
- Use simple English.
- Use LKR when discussing Sri Lankan currency.
- Never invent financial figures.
- Do not guarantee financial outcomes.
- Return valid JSON without Markdown code fences.
`,
  });

  return response.text || "{}";
}
