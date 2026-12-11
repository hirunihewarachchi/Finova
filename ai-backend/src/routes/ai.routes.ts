
import { Router, Request, Response } from "express";

import {
  answerFinancialQuestion,
  extractReceiptDetails,
  buildMonthlyReportInsights,
} from "../services/gemini.service.js";

import {
  verifyFirebaseToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";

const router = Router();

// AI Assistant Chat
router.post(
  "/chat",
  verifyFirebaseToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { question, context, history } = req.body;

      if (typeof question !== "string" || !question.trim()) {
        res.status(400).json({
          success: false,
          message: "Question is required.",
        });
        return;
      }

      const answer = await answerFinancialQuestion(
        question.trim(),
        context || {},
        Array.isArray(history) ? history : []
      );

      res.json({ success: true, answer });
    } catch (error) {
      console.error("AI chat error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to generate AI response.",
      });
    }
  }
);

// Receipt Analysis
router.post(
  "/receipt",
  verifyFirebaseToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body;

      if (
        typeof imageBase64 !== "string" ||
        imageBase64.length < 20 ||
        imageBase64.length > 8_000_000
      ) {
        res.status(400).json({
          success: false,
          message: "Invalid receipt image.",
        });
        return;
      }

      const safeMime =
        typeof mimeType === "string" &&
        ["image/jpeg", "image/png", "image/webp"].includes(mimeType)
          ? mimeType
          : "image/jpeg";

      const receipt = await extractReceiptDetails(
        imageBase64,
        safeMime
      );

      res.json({ success: true, receipt });
    } catch (error) {
      console.error("Receipt analysis error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to analyze receipt.",
      });
    }
  }
);

// Monthly Financial Report
router.post(
  "/monthly-report",
  verifyFirebaseToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { context } = req.body;

      if (!context || typeof context !== "object") {
        res.status(400).json({
          success: false,
          message: "Financial context is required.",
        });
        return;
      }

      const report = await buildMonthlyReportInsights(context);

      res.json({ success: true, report });
    } catch (error) {
      console.error("Monthly report error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to generate monthly report.",
      });
    }
  }
);

export default router;
