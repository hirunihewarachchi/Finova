import { ExpenseCategory, IncomeCategory, PaymentMethod } from "@/types/finance";

export interface ThemePalette {
  mode: "light" | "dark";
  primary: string;
  primaryLight: string;
  secondary: string;
  secondaryLight: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  income: string;
  incomeBg: string;
  expense: string;
  expenseBg: string;
  warning: string;
  warningBg: string;
  info: string;
  infoBg: string;
  cardShadow: string;
}

export const LightTheme: ThemePalette = {
  mode: "light",
  primary: "#0F2942", // Deep navy
  primaryLight: "#1E4268",
  secondary: "#0D9488", // Teal
  secondaryLight: "#CCFBF1",
  background: "#F4F6F9",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F5F9",
  text: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#94A3B8",
  border: "#E2E8F0",
  income: "#16A34A",
  incomeBg: "#DCFCE7",
  expense: "#E11D48",
  expenseBg: "#FFE4E6",
  warning: "#D97706",
  warningBg: "#FEF3C7",
  info: "#2563EB",
  infoBg: "#DBEAFE",
  cardShadow: "#0F172A",
};

export const DarkTheme: ThemePalette = {
  mode: "dark",
  primary: "#38BDF8",
  primaryLight: "#0F2942",
  secondary: "#2DD4BF",
  secondaryLight: "#134E4A",
  background: "#0B1120",
  surface: "#1E293B",
  surfaceAlt: "#334155",
  text: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#64748B",
  border: "#334155",
  income: "#4ADE80",
  incomeBg: "#14532D",
  expense: "#FB7185",
  expenseBg: "#881337",
  warning: "#FBBF24",
  warningBg: "#78350F",
  info: "#60A5FA",
  infoBg: "#1E3A8A",
  cardShadow: "#000000",
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
};

export const INCOME_CATEGORIES: IncomeCategory[] = [
  "Salary",
  "Freelancing",
  "Business",
  "Allowance",
  "Other income",
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Food",
  "Transportation",
  "Education",
  "Shopping",
  "Healthcare",
  "Bills",
  "Entertainment",
  "Housing",
  "Other expenses",
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Cash",
  "Card",
  "Bank Transfer",
  "Digital Wallet",
  "Other",
];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "#F97316",
  Transportation: "#3B82F6",
  Education: "#8B5CF6",
  Shopping: "#EC4899",
  Healthcare: "#10B981",
  Bills: "#EAB308",
  Entertainment: "#6366F1",
  Housing: "#14B8A6",
  "Other expenses": "#64748B",
  Salary: "#16A34A",
  Freelancing: "#0D9488",
  Business: "#2563EB",
  Allowance: "#059669",
  "Other income": "#475569",
  Overall: "#0F2942",
};

export const getCategoryColor = (category: string): string => {
  return CATEGORY_COLORS[category] || "#64748B";
};
