export type TransactionType = "income" | "expense";

export type IncomeCategory =
  | "Salary"
  | "Freelancing"
  | "Business"
  | "Allowance"
  | "Other income";

export type ExpenseCategory =
  | "Food"
  | "Transportation"
  | "Education"
  | "Shopping"
  | "Healthcare"
  | "Bills"
  | "Entertainment"
  | "Housing"
  | "Other expenses";

export type TransactionCategory = IncomeCategory | ExpenseCategory;

export type PaymentMethod =
  | "Cash"
  | "Card"
  | "Bank Transfer"
  | "Digital Wallet"
  | "Other";

export interface NotificationPreferences {
  budgetAlerts: boolean;
  savingsMilestones: boolean;
  monthlyReports: boolean;
  spendingReminders: boolean;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  currency: string;
  aiConsent: boolean;
  themePreference: "light" | "dark" | "system";
  notifications: NotificationPreferences;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory | string;
  date: Date;
  paymentMethod: PaymentMethod | string;
  description: string;
  receiptId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface TransactionInput {
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: Date;
  paymentMethod: string;
  description?: string;
  receiptId?: string | null;
}

export interface Budget {
  id: string;
  name: string;
  category: string; // "Overall" for monthly total limit, or specific ExpenseCategory
  limit: number;
  month: string; // YYYY-MM
  createdAt: Date | null;
  updatedAt?: Date | null;
}

export interface BudgetInput {
  name: string;
  category: string;
  limit: number;
  month: string;
}

export interface BudgetWithProgress extends Budget {
  spent: number;
  remaining: number;
  percentage: number;
  status: "safe" | "warning" | "exceeded";
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: Date | null;
  description: string;
  createdAt: Date | null;
  updatedAt?: Date | null;
}

export interface SavingsGoalInput {
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: Date | null;
  description?: string;
}

export interface ReceiptLineItem {
  name: string;
  quantity?: number;
  price: number;
}

export interface Receipt {
  id: string;
  transactionId: string | null;
  merchantName: string;
  receiptNumber: string;
  receiptDate: Date | null;
  subtotal: number | null;
  tax: number | null;
  total: number;
  currency: string;
  imageUrl: string | null;
  storagePath: string | null;
  extractionMethod: "qr" | "ai" | "manual";
  rawContent?: string;
  items?: ReceiptLineItem[];
  createdAt: Date | null;
}

export interface ExtractedReceiptData {
  merchantName: string;
  receiptNumber: string;
  receiptDate: string; // ISO YYYY-MM-DD
  items: ReceiptLineItem[];
  subtotal: number | null;
  tax: number | null;
  total: number;
  currency: string;
  suggestedCategory: ExpenseCategory;
  extractionMethod: "qr" | "ai";
  rawContent?: string;
  confidenceNote?: string;
}

export interface AIReport {
  id: string;
  month: string; // YYYY-MM
  title: string;
  summary: string;
  incomeTotal: number;
  expenseTotal: number;
  netCashFlow: number;
  topCategories: { category: string; amount: number; percentage: number }[];
  budgetPerformance: string;
  savingsProgress: string;
  observations: string[];
  recommendations: string[];
  healthScore: number;
  healthExplanation: string;
  createdAt: Date | null;
}

export interface AIChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export interface InAppNotification {
  id: string;
  title: string;
  message: string;
  type: "warning" | "danger" | "success" | "info";
  route?: string;
}
