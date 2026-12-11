
import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type {
  AIReport,
  ExtractedReceiptData,
  Transaction,
  BudgetWithProgress,
  SavingsGoal,
} from "@/types/finance";

import type { FinancialSummary } from "@/utils/analytics";
import { toISODateString } from "@/utils/format";

const AI_API_URL = process.env.EXPO_PUBLIC_AI_API_URL;

export interface FinancialAIContext {
  currency: string;
  month: string;
  summary: {
    totalBalance: number;
    totalIncome: number;
    totalExpenses: number;
    currentMonthIncome: number;
    currentMonthExpense: number;
    currentMonthNet: number;
    previousMonthExpense: number;
    averageDailySpending: number;
    averageMonthlyExpense: number;
    predictedNextMonthExpense: number | null;
    healthScore: number;
  };
  expenseBreakdown: {
    category: string;
    amount: number;
    percentage: number;
  }[];
  categoryChanges: {
    category: string;
    current: number;
    previous: number;
    delta: number;
  }[];
  budgets: {
    name: string;
    category: string;
    limit: number;
    spent: number;
    remaining: number;
    percentage: number;
  }[];
  savingsGoals: {
    name: string;
    targetAmount: number;
    currentAmount: number;
    percentage: number;
  }[];
  recentTransactions: {
    title: string;
    amount: number;
    type: string;
    category: string;
    date: string;
  }[];
}

type MonthlyAIReport = {
  summary: string;
  budgetPerformance: string;
  savingsProgress: string;
  observations: string[];
  recommendations: string[];
};

// Common authenticated API request
async function aiRequest<T>(
  endpoint: string,
  body: Record<string, unknown>
): Promise<T> {
  if (!AI_API_URL) {
    throw new Error("FINOVA AI backend URL is missing from .env.");
  }

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in again to use FINOVA AI.");
  }

  const token = await user.getIdToken();

  let response: Response;

  try {
    response = await fetch(`${AI_API_URL}/api/ai/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Cannot connect to FINOVA AI backend. Check your internet connection and backend server."
    );
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || "FINOVA AI request failed."
    );
  }

  return data as T;
}

// Build financial context
export function buildFinancialAIContext(
  currency: string,
  month: string,
  summary: FinancialSummary,
  budgets: BudgetWithProgress[],
  savingsGoals: SavingsGoal[],
  transactions: Transaction[]
): FinancialAIContext {
  return {
    currency,
    month,
    summary: {
      totalBalance: summary.totalBalance,
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      currentMonthIncome: summary.currentMonthIncome,
      currentMonthExpense: summary.currentMonthExpense,
      currentMonthNet: summary.currentMonthNet,
      previousMonthExpense: summary.previousMonthExpense,
      averageDailySpending: Math.round(summary.averageDailySpending),
      averageMonthlyExpense: Math.round(summary.averageMonthlyExpense),
      predictedNextMonthExpense: summary.predictedNextMonthExpense,
      healthScore: summary.healthScore,
    },
    expenseBreakdown: summary.expenseBreakdown.slice(0, 9).map((c) => ({
      category: c.category,
      amount: c.amount,
      percentage: Number(c.percentage.toFixed(1)),
    })),
    categoryChanges: summary.categoryChanges.slice(0, 6),
    budgets: budgets.map((b) => ({
      name: b.name,
      category: b.category,
      limit: b.limit,
      spent: b.spent,
      remaining: b.remaining,
      percentage: Number(b.percentage.toFixed(1)),
    })),
    savingsGoals: savingsGoals.map((g) => ({
      name: g.name,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      percentage:
        g.targetAmount > 0
          ? Number(((g.currentAmount / g.targetAmount) * 100).toFixed(1))
          : 0,
    })),
    recentTransactions: transactions.slice(0, 20).map((t) => ({
      title: t.title,
      amount: t.amount,
      type: t.type,
      category: t.category,
      date: toISODateString(t.date),
    })),
  };
}

// Receipt AI analysis
export async function extractReceiptWithAI(
  imageBase64: string,
  mimeType: string
): Promise<ExtractedReceiptData> {
  const result = await aiRequest<{ receipt: string }>("receipt", {
    imageBase64,
    mimeType,
  });

  try {
    return JSON.parse(result.receipt) as ExtractedReceiptData;
  } catch {
    throw new Error("AI returned invalid receipt data. Please try again.");
  }
}

// Financial AI Assistant
export async function askFinancialAssistant(
  question: string,
  context: FinancialAIContext,
  history: { role: "user" | "assistant"; content: string }[]
): Promise<string> {
  const result = await aiRequest<{ answer: string }>("chat", {
    question,
    context,
    history,
  });

  return result.answer;
}

// Monthly AI Report
export async function generateMonthlyAIReport(
  context: FinancialAIContext
): Promise<MonthlyAIReport> {
  const result = await aiRequest<{ report: string }>(
    "monthly-report",
    { context }
  );

  try {
    const report = JSON.parse(result.report) as MonthlyAIReport;

    if (
      typeof report.summary !== "string" ||
      !Array.isArray(report.observations) ||
      !Array.isArray(report.recommendations)
    ) {
      throw new Error("Invalid report structure.");
    }

    return report;
  } catch {
    throw new Error(
      "AI returned an invalid monthly report. Please try again."
    );
  }
}

// Save AI report to Firestore
export async function saveAIReport(
  uid: string,
  report: Omit<AIReport, "id" | "createdAt">
): Promise<string> {
  const docRef = await addDoc(
    collection(db, "users", uid, "aiReports"),
    {
      ...report,
      createdAt: serverTimestamp(),
    }
  );

  return docRef.id;
}

// Get saved AI reports
export async function getAIReports(uid: string): Promise<AIReport[]> {
  const q = query(
    collection(db, "users", uid, "aiReports"),
    orderBy("createdAt", "desc")
  );

  const snap = await getDocs(q);

  return snap.docs.map((d) => {
    const data = d.data();

    return {
      id: d.id,
      month: String(data.month || ""),
      title: String(data.title || "Monthly Financial Report"),
      summary: String(data.summary || ""),
      incomeTotal: Number(data.incomeTotal || 0),
      expenseTotal: Number(data.expenseTotal || 0),
      netCashFlow: Number(data.netCashFlow || 0),
      topCategories: Array.isArray(data.topCategories)
        ? data.topCategories
        : [],
      budgetPerformance: String(data.budgetPerformance || ""),
      savingsProgress: String(data.savingsProgress || ""),
      observations: Array.isArray(data.observations)
        ? data.observations
        : [],
      recommendations: Array.isArray(data.recommendations)
        ? data.recommendations
        : [],
      healthScore: Number(data.healthScore || 0),
      healthExplanation: String(data.healthExplanation || ""),
      createdAt:
        data.createdAt instanceof Timestamp
          ? data.createdAt.toDate()
          : null,
    };
  });
}
