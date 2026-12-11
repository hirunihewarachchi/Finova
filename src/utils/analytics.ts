import type {
  Budget,
  BudgetWithProgress,
  SavingsGoal,
  Transaction,
} from "@/types/finance";
import { getMonthKey } from "./format";

export interface CategorySummary {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface FinancialSummary {
  totalBalance: number;
  totalIncome: number;
  totalExpenses: number;
  currentMonthIncome: number;
  currentMonthExpense: number;
  currentMonthNet: number;
  previousMonthExpense: number;
  monthlyExpenseChangePct: number | null;
  thisWeekExpense: number;
  lastWeekExpense: number;
  weeklyExpenseChangePct: number | null;
  averageDailySpending: number;
  averageMonthlyExpense: number;
  highestSpendingCategory: CategorySummary | null;
  mostFrequentExpenseCategory: CategorySummary | null;
  expenseBreakdown: CategorySummary[];
  monthlyTrends: MonthlyTrendPoint[];
  categoryChanges: {
    category: string;
    current: number;
    previous: number;
    delta: number;
  }[];
  totalSavingsSaved: number;
  totalSavingsTarget: number;
  overallSavingsPct: number;
  healthScore: number;
  healthExplanation: string;
  predictedNextMonthExpense: number | null;
  predictionAssumptions: string;
}

export function computeBudgetProgress(
  budgets: Budget[],
  transactions: Transaction[]
): BudgetWithProgress[] {
  return budgets.map((budget) => {
    const spent = transactions
      .filter((t) => {
        if (t.type !== "expense") return false;
        const txMonth = getMonthKey(t.date);
        if (txMonth !== budget.month) return false;
        if (budget.category === "Overall") return true;
        return t.category === budget.category;
      })
      .reduce((sum, t) => sum + t.amount, 0);

    const remaining = budget.limit - spent;
    const percentage = budget.limit > 0 ? (spent / budget.limit) * 100 : 0;
    const status: BudgetWithProgress["status"] =
      percentage >= 100 ? "exceeded" : percentage >= 80 ? "warning" : "safe";

    return {
      ...budget,
      spent,
      remaining,
      percentage,
      status,
    };
  });
}

export function computeFinancialSummary(
  transactions: Transaction[],
  budgets: Budget[],
  savingsGoals: SavingsGoal[],
  referenceDate: Date = new Date()
): FinancialSummary {
  const currentMonthKey = getMonthKey(referenceDate);
  const prevMonthDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() - 1,
    1
  );
  const previousMonthKey = getMonthKey(prevMonthDate);

  let totalIncome = 0;
  let totalExpenses = 0;
  let currentMonthIncome = 0;
  let currentMonthExpense = 0;
  let previousMonthExpense = 0;

  const nowMs = referenceDate.getTime();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const sevenDaysAgo = nowMs - 7 * oneDayMs;
  const fourteenDaysAgo = nowMs - 14 * oneDayMs;
  let thisWeekExpense = 0;
  let lastWeekExpense = 0;

  const currentCatTotals: Record<string, { amount: number; count: number }> = {};
  const prevCatTotals: Record<string, number> = {};
  const allExpenseCatTotals: Record<string, { amount: number; count: number }> = {};
  const monthBuckets: Record<string, { income: number; expense: number }> = {};

  for (const tx of transactions) {
    const mKey = getMonthKey(tx.date);
    if (!monthBuckets[mKey]) {
      monthBuckets[mKey] = { income: 0, expense: 0 };
    }

    if (tx.type === "income") {
      totalIncome += tx.amount;
      monthBuckets[mKey].income += tx.amount;
      if (mKey === currentMonthKey) {
        currentMonthIncome += tx.amount;
      }
    } else {
      totalExpenses += tx.amount;
      monthBuckets[mKey].expense += tx.amount;

      if (!allExpenseCatTotals[tx.category]) {
        allExpenseCatTotals[tx.category] = { amount: 0, count: 0 };
      }
      allExpenseCatTotals[tx.category].amount += tx.amount;
      allExpenseCatTotals[tx.category].count += 1;

      if (mKey === currentMonthKey) {
        currentMonthExpense += tx.amount;
        if (!currentCatTotals[tx.category]) {
          currentCatTotals[tx.category] = { amount: 0, count: 0 };
        }
        currentCatTotals[tx.category].amount += tx.amount;
        currentCatTotals[tx.category].count += 1;
      } else if (mKey === previousMonthKey) {
        previousMonthExpense += tx.amount;
        prevCatTotals[tx.category] = (prevCatTotals[tx.category] || 0) + tx.amount;
      }

      const txMs = tx.date.getTime();
      if (txMs >= sevenDaysAgo && txMs <= nowMs) {
        thisWeekExpense += tx.amount;
      } else if (txMs >= fourteenDaysAgo && txMs < sevenDaysAgo) {
        lastWeekExpense += tx.amount;
      }
    }
  }

  const totalBalance = totalIncome - totalExpenses;
  const currentMonthNet = currentMonthIncome - currentMonthExpense;

  const monthlyExpenseChangePct =
    previousMonthExpense > 0
      ? ((currentMonthExpense - previousMonthExpense) / previousMonthExpense) *
        100
      : null;

  const weeklyExpenseChangePct =
    lastWeekExpense > 0
      ? ((thisWeekExpense - lastWeekExpense) / lastWeekExpense) * 100
      : null;

  const daysElapsedInMonth = Math.max(1, referenceDate.getDate());
  const averageDailySpending = currentMonthExpense / daysElapsedInMonth;

  const activeExpenseMonths = Object.values(monthBuckets).filter(
    (b) => b.expense > 0
  );
  const averageMonthlyExpense =
    activeExpenseMonths.length > 0
      ? activeExpenseMonths.reduce((s, b) => s + b.expense, 0) /
        activeExpenseMonths.length
      : 0;

  // Expense breakdown for current month (or all-time if current month is empty)
  const breakdownSource =
    currentMonthExpense > 0 ? currentCatTotals : allExpenseCatTotals;
  const breakdownDenominator =
    currentMonthExpense > 0 ? currentMonthExpense : totalExpenses;

  const expenseBreakdown: CategorySummary[] = Object.entries(breakdownSource)
    .map(([category, info]) => ({
      category,
      amount: info.amount,
      count: info.count,
      percentage:
        breakdownDenominator > 0
          ? (info.amount / breakdownDenominator) * 100
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const highestSpendingCategory =
    expenseBreakdown.length > 0 ? expenseBreakdown[0] : null;

  const mostFrequentExpenseCategory =
    expenseBreakdown.length > 0
      ? [...expenseBreakdown].sort((a, b) => b.count - a.count)[0]
      : null;

  // Last 6 months trends
  const monthlyTrends: MonthlyTrendPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - i,
      1
    );
    const key = getMonthKey(d);
    const bucket = monthBuckets[key] || { income: 0, expense: 0 };
    monthlyTrends.push({
      monthKey: key,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      income: bucket.income,
      expense: bucket.expense,
      net: bucket.income - bucket.expense,
    });
  }

  // Category changes (current month vs previous month)
  const allCats = new Set([
    ...Object.keys(currentCatTotals),
    ...Object.keys(prevCatTotals),
  ]);
  const categoryChanges = Array.from(allCats)
    .map((category) => {
      const current = currentCatTotals[category]?.amount || 0;
      const previous = prevCatTotals[category] || 0;
      return {
        category,
        current,
        previous,
        delta: current - previous,
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  // Savings progress
  const totalSavingsSaved = savingsGoals.reduce(
    (sum, g) => sum + g.currentAmount,
    0
  );
  const totalSavingsTarget = savingsGoals.reduce(
    (sum, g) => sum + g.targetAmount,
    0
  );
  const overallSavingsPct =
    totalSavingsTarget > 0
      ? Math.min(100, (totalSavingsSaved / totalSavingsTarget) * 100)
      : 0;

  // Budget adherence for current month
  const currentBudgets = computeBudgetProgress(
    budgets.filter((b) => b.month === currentMonthKey),
    transactions
  );

  // Transparent Financial Health Score (0-100)
  let healthScore = 50;
  const reasons: string[] = [];

  if (transactions.length === 0) {
    healthScore = 0;
    reasons.push("No transactions recorded yet.");
  } else {
    // 1. Cash flow component (up to +25 or -20)
    if (currentMonthIncome > 0) {
      const savingsRate =
        (currentMonthIncome - currentMonthExpense) / currentMonthIncome;
      if (savingsRate >= 0.2) {
        healthScore += 25;
        reasons.push("Strong positive cash flow (>= 20% saved this month).");
      } else if (savingsRate > 0) {
        healthScore += 15;
        reasons.push("Positive monthly cash flow.");
      } else {
        healthScore -= 15;
        reasons.push("Monthly expenses exceed monthly income.");
      }
    } else if (currentMonthExpense > 0) {
      healthScore -= 10;
      reasons.push("Expenses recorded without income this month.");
    }

    // 2. Budget adherence component (up to +15 or -15)
    if (currentBudgets.length > 0) {
      const exceededCount = currentBudgets.filter(
        (b) => b.status === "exceeded"
      ).length;
      if (exceededCount === 0) {
        healthScore += 15;
        reasons.push("All active monthly budgets are within limits.");
      } else {
        healthScore -= Math.min(15, exceededCount * 7);
        reasons.push(`${exceededCount} budget(s) exceeded this month.`);
      }
    } else {
      reasons.push("No monthly budgets configured yet.");
    }

    // 3. Savings goals component (up to +10)
    if (savingsGoals.length > 0 && overallSavingsPct > 0) {
      healthScore += Math.min(10, Math.round(overallSavingsPct / 10));
      reasons.push(
        `Savings goals are ${overallSavingsPct.toFixed(0)}% funded.`
      );
    }
  }

  healthScore = Math.max(0, Math.min(100, Math.round(healthScore)));

  // Expense prediction (simple weighted moving average over active months)
  const recentExpenseValues = monthlyTrends
    .map((m) => m.expense)
    .filter((v) => v > 0);
  let predictedNextMonthExpense: number | null = null;
  let predictionAssumptions =
    "Insufficient historical expense data (at least 2 months with expenses recommended).";

  if (recentExpenseValues.length >= 2) {
    const weights = recentExpenseValues.map((_, idx) => idx + 1);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const weighted = recentExpenseValues.reduce(
      (sum, val, idx) => sum + val * weights[idx],
      0
    );
    predictedNextMonthExpense = Math.round(weighted / weightSum);
    predictionAssumptions = `Estimated using a weighted average of your last ${recentExpenseValues.length} active spending month(s), giving higher weight to recent months. This is an estimate, not a guarantee.`;
  } else if (currentMonthExpense > 0) {
    const daysInMonth = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() + 1,
      0
    ).getDate();
    predictedNextMonthExpense = Math.round(averageDailySpending * daysInMonth);
    predictionAssumptions = `Projected from your current month daily average (${daysElapsedInMonth} day(s) elapsed × ${daysInMonth} days). Add more months of data for higher accuracy.`;
  }

  return {
    totalBalance,
    totalIncome,
    totalExpenses,
    currentMonthIncome,
    currentMonthExpense,
    currentMonthNet,
    previousMonthExpense,
    monthlyExpenseChangePct,
    thisWeekExpense,
    lastWeekExpense,
    weeklyExpenseChangePct,
    averageDailySpending,
    averageMonthlyExpense,
    highestSpendingCategory,
    mostFrequentExpenseCategory,
    expenseBreakdown,
    monthlyTrends,
    categoryChanges,
    totalSavingsSaved,
    totalSavingsTarget,
    overallSavingsPct,
    healthScore,
    healthExplanation: reasons.join(" "),
    predictedNextMonthExpense,
    predictionAssumptions,
  };
}
