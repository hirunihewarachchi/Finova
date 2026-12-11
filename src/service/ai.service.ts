import { httpsCallable } from "firebase/functions";
import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db, functions } from "./firebase";
import type {
  AIReport,
  ExtractedReceiptData,
  Transaction,
  BudgetWithProgress,
  SavingsGoal,
} from "@/types/finance";
import type { FinancialSummary } from "@/utils/analytics";
import { toISODateString } from "@/utils/format";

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
  expenseBreakdown: { category: string; amount: number; percentage: number }[];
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

function mapCloudFunctionError(err: unknown): Error {
  const e = err as { code?: string; message?: string };
  if (
    e?.code === "functions/not-found" ||
    e?.code === "functions/unavailable"
  ) {
    return new Error(
      "FINOVA AI Cloud Function is not reachable yet. Deploy Firebase Cloud Functions with your server-side GEMINI_API_KEY configured."
    );
  }
  if (e?.code === "functions/unauthenticated") {
    return new Error("Please sign in again to use AI features.");
  }
  if (e?.code === "functions/resource-exhausted") {
    return new Error("AI request limit reached. Please wait a moment and try again.");
  }
  return new Error(e?.message || "AI service request failed.");
}

export async function extractReceiptWithAI(
  imageBase64: string,
  mimeType: string
): Promise<ExtractedReceiptData> {
  try {
    const callable = httpsCallable<
      { imageBase64: string; mimeType: string },
      ExtractedReceiptData
    >(functions, "extractReceipt");
    const result = await callable({ imageBase64, mimeType });
    return result.data;
  } catch (err) {
    throw mapCloudFunctionError(err);
  }
}

export async function askFinancialAssistant(
  question: string,
  context: FinancialAIContext,
  history: { role: "user" | "assistant"; content: string }[]
): Promise<string> {
  try {
    const callable = httpsCallable<
      {
        question: string;
        context: FinancialAIContext;
        history: { role: "user" | "assistant"; content: string }[];
      },
      { answer: string }
    >(functions, "financialAssistantChat");
    const result = await callable({ question, context, history });
    return result.data.answer;
  } catch (err) {
    throw mapCloudFunctionError(err);
  }
}

export async function generateMonthlyAIReport(
  context: FinancialAIContext
): Promise<{
  summary: string;
  budgetPerformance: string;
  savingsProgress: string;
  observations: string[];
  recommendations: string[];
}> {
  try {
    const callable = httpsCallable<
      { context: FinancialAIContext },
      {
        summary: string;
        budgetPerformance: string;
        savingsProgress: string;
        observations: string[];
        recommendations: string[];
      }
    >(functions, "generateMonthlyReport");
    const result = await callable({ context });
    return result.data;
  } catch (err) {
    throw mapCloudFunctionError(err);
  }
}

export async function saveAIReport(
  uid: string,
  report: Omit<AIReport, "id" | "createdAt">
): Promise<string> {
  const docRef = await addDoc(collection(db, "users", uid, "aiReports"), {
    ...report,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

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
      topCategories: Array.isArray(data.topCategories) ? data.topCategories : [],
      budgetPerformance: String(data.budgetPerformance || ""),
      savingsProgress: String(data.savingsProgress || ""),
      observations: Array.isArray(data.observations) ? data.observations : [],
      recommendations: Array.isArray(data.recommendations)
        ? data.recommendations
        : [],
      healthScore: Number(data.healthScore || 0),
      healthExplanation: String(data.healthExplanation || ""),
      createdAt:
        data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null,
    };
  });
}
