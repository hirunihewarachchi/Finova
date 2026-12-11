import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import {
  answerFinancialQuestion,
  buildMonthlyReportInsights,
  extractReceiptDetails,
} from "./services/gemini.service";

initializeApp();

const geminiApiKey = defineSecret("GEMINI_API_KEY");

export const extractReceipt = onCall(
  { secrets: [geminiApiKey], cors: true },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "Authentication required.");
    }

    const { imageBase64, mimeType } = request.data || {};
    if (
      typeof imageBase64 !== "string" ||
      imageBase64.length < 20 ||
      imageBase64.length > 8_000_000
    ) {
      throw new HttpsError("invalid-argument", "Invalid receipt image payload.");
    }

    const safeMime =
      typeof mimeType === "string" && mimeType.startsWith("image/")
        ? mimeType
        : "image/jpeg";

    try {
      return await extractReceiptDetails(
        geminiApiKey.value(),
        imageBase64,
        safeMime
      );
    } catch (err) {
      throw new HttpsError(
        "internal",
        err instanceof Error ? err.message : "Receipt extraction failed."
      );
    }
  }
);

export const financialAssistantChat = onCall(
  { secrets: [geminiApiKey], cors: true },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "Authentication required.");
    }

    const { question, context, history } = request.data || {};
    if (typeof question !== "string" || !question.trim() || question.length > 1000) {
      throw new HttpsError("invalid-argument", "Invalid question.");
    }

    try {
      const answer = await answerFinancialQuestion(
        geminiApiKey.value(),
        question.trim(),
        context || {},
        Array.isArray(history) ? history : []
      );
      return { answer };
    } catch (err) {
      throw new HttpsError(
        "internal",
        err instanceof Error ? err.message : "AI chat failed."
      );
    }
  }
);

export const generateMonthlyReport = onCall(
  { secrets: [geminiApiKey], cors: true },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "Authentication required.");
    }

    const { context } = request.data || {};
    if (!context || typeof context !== "object") {
      throw new HttpsError("invalid-argument", "Financial context is required.");
    }

    try {
      return await buildMonthlyReportInsights(geminiApiKey.value(), context);
    } catch (err) {
      throw new HttpsError(
        "internal",
        err instanceof Error ? err.message : "Report generation failed."
      );
    }
  }
);
