import { GoogleGenAI } from "@google/genai";

function getClient(apiKey: string): GoogleGenAI {
  if (!apiKey) {
    throw new Error("Server GEMINI_API_KEY is not configured.");
  }
  return new GoogleGenAI({ apiKey });
}

export async function extractReceiptDetails(
  apiKey: string,
  imageBase64: string,
  mimeType: string
) {
  const ai = getClient(apiKey);

  const prompt = `Analyze this receipt image and extract structured JSON ONLY (no markdown fences).
Return exactly this JSON shape:
{
  "merchantName": string,
  "receiptNumber": string,
  "receiptDate": "YYYY-MM-DD",
  "items": [{"name": string, "quantity": number, "price": number}],
  "subtotal": number | null,
  "tax": number | null,
  "total": number,
  "currency": string (default "LKR" if Sri Lankan Rupees or unclear),
  "suggestedCategory": one of ["Food", "Transportation", "Education", "Shopping", "Healthcare", "Bills", "Entertainment", "Housing", "Other expenses"]
}
If a field is unreadable, use "" for strings, [] for items, null for optional numbers, and 0 for total.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          { inlineData: { data: imageBase64, mimeType } },
        ],
      },
    ],
  });

  const rawText = (response.text || "").trim();
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned);
  return {
    merchantName: String(parsed.merchantName || ""),
    receiptNumber: String(parsed.receiptNumber || ""),
    receiptDate: String(parsed.receiptDate || new Date().toISOString().slice(0, 10)),
    items: Array.isArray(parsed.items) ? parsed.items : [],
    subtotal: parsed.subtotal !== null ? Number(parsed.subtotal) : null,
    tax: parsed.tax !== null ? Number(parsed.tax) : null,
    total: Number(parsed.total || 0),
    currency: String(parsed.currency || "LKR"),
    suggestedCategory: String(parsed.suggestedCategory || "Other expenses"),
    extractionMethod: "ai" as const,
  };
}

export async function answerFinancialQuestion(
  apiKey: string,
  question: string,
  context: Record<string, unknown>,
  history: { role: string; content: string }[]
): Promise<string> {
  const ai = getClient(apiKey);

  const systemInstruction = `You are FINOVA AI, a helpful personal finance assistant for a user in Sri Lanka (default currency LKR).
STRICT RULES:
1. Only cite numbers present in the provided pre-computed JSON financial context. Never invent or fabricate transactions, totals, or percentages.
2. If historical data is missing or insufficient, state that clearly.
3. Never present expense predictions as guaranteed facts.
4. Provide educational budgeting and organization suggestions only — never personalized investment advice or guaranteed financial outcomes.
5. Keep responses concise, clear, and actionable.`;

  const historyText = history
    .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}`)
    .join("\n");

  const prompt = `${systemInstruction}

USER FINANCIAL CONTEXT (VERIFIED DATA):
${JSON.stringify(context)}

RECENT CONVERSATION:
${historyText}

USER QUESTION:
${question}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });

  return (response.text || "I could not generate a response.").trim();
}

export async function buildMonthlyReportInsights(
  apiKey: string,
  context: Record<string, unknown>
) {
  const ai = getClient(apiKey);

  const prompt = `Generate a concise monthly financial report JSON ONLY (no markdown fences) using ONLY the provided verified data.
Return:
{
  "summary": string (2-3 sentences),
  "budgetPerformance": string (1-2 sentences),
  "savingsProgress": string (1-2 sentences),
  "observations": string[] (3 concise bullet points),
  "recommendations": string[] (3 educational, non-guaranteed suggestions)
}

VERIFIED FINANCIAL DATA:
${JSON.stringify(context)}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });

  const rawText = (response.text || "").trim();
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return JSON.parse(cleaned);
}
