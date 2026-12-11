import { useMemo } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  BarChart3,
  CalendarDays,
  Repeat,
  TrendingDown,
  TrendingUp,
} from "lucide-react-native";
import {
  CategoryDonutChart,
  IncomeExpenseBarChart,
} from "@/components/analytics/FinanceCharts";
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { useAuth } from "@/hooks/useAuth";
import { useBudgets } from "@/hooks/useBudgets";
import { useSavings } from "@/hooks/useSavings";
import { useTheme } from "@/hooks/useTheme";
import { useTransactions } from "@/hooks/useTransactions";
import { computeFinancialSummary } from "@/utils/analytics";
import { formatCurrency } from "@/utils/format";

export default function AnalyticsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { userProfile } = useAuth();
  const currency = userProfile?.currency || "LKR";

  const { transactions, loading } = useTransactions();
  const { budgetsWithProgress } = useBudgets(transactions);
  const { goals } = useSavings();

  const summary = useMemo(
    () =>
      computeFinancialSummary(
        transactions,
        budgetsWithProgress,
        goals,
        new Date()
      ),
    [transactions, budgetsWithProgress, goals]
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Financial Analytics"
        subtitle="Real-time insights from your records"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.secondary}
            style={{ marginTop: 40 }}
          />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<BarChart3 size={28} color={theme.secondary} />}
            title="No analytics data yet"
            description="Add income and expense transactions to view category breakdowns, monthly trends, and spending comparisons."
            actionLabel="Add Transaction"
            onAction={() => router.push("/(dashboard)/transaction/form")}
          />
        ) : (
          <>
            {/* Net Cash Flow & Totals */}
            <View style={styles.row}>
              <View
                style={[
                  styles.statCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                  Net Cash Flow (All Time)
                </Text>
                <Text
                  style={[
                    styles.statVal,
                    {
                      color:
                        summary.totalBalance >= 0
                          ? theme.income
                          : theme.expense,
                    },
                  ]}
                >
                  {formatCurrency(summary.totalBalance, currency)}
                </Text>
              </View>
              <View
                style={[
                  styles.statCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                  This Month Net
                </Text>
                <Text
                  style={[
                    styles.statVal,
                    {
                      color:
                        summary.currentMonthNet >= 0
                          ? theme.income
                          : theme.expense,
                    },
                  ]}
                >
                  {formatCurrency(summary.currentMonthNet, currency)}
                </Text>
              </View>
            </View>

            {/* Monthly & Weekly Comparisons */}
            <View style={styles.row}>
              <View
                style={[
                  styles.statCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.statHeader}>
                  <CalendarDays size={15} color={theme.primary} />
                  <Text
                    style={[styles.statLabel, { color: theme.textSecondary }]}
                  >
                    Monthly Change
                  </Text>
                </View>
                <Text style={[styles.statVal, { color: theme.text }]}>
                  {summary.monthlyExpenseChangePct === null
                    ? "N/A"
                    : `${summary.monthlyExpenseChangePct >= 0 ? "+" : ""}${summary.monthlyExpenseChangePct.toFixed(1)}%`}
                </Text>
                <Text style={[styles.statSub, { color: theme.textMuted }]}>
                  vs last month ({formatCurrency(summary.previousMonthExpense, currency)})
                </Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.statHeader}>
                  {summary.weeklyExpenseChangePct !== null &&
                  summary.weeklyExpenseChangePct > 0 ? (
                    <TrendingUp size={15} color={theme.expense} />
                  ) : (
                    <TrendingDown size={15} color={theme.income} />
                  )}
                  <Text
                    style={[styles.statLabel, { color: theme.textSecondary }]}
                  >
                    Weekly Change
                  </Text>
                </View>
                <Text style={[styles.statVal, { color: theme.text }]}>
                  {summary.weeklyExpenseChangePct === null
                    ? "N/A"
                    : `${summary.weeklyExpenseChangePct >= 0 ? "+" : ""}${summary.weeklyExpenseChangePct.toFixed(1)}%`}
                </Text>
                <Text style={[styles.statSub, { color: theme.textMuted }]}>
                  7d: {formatCurrency(summary.thisWeekExpense, currency)}
                </Text>
              </View>
            </View>

            {/* 6-Month Income vs Expense Trend */}
            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                6-Month Income vs Expenses
              </Text>
              <IncomeExpenseBarChart
                data={summary.monthlyTrends}
                currency={currency}
              />
            </View>

            {/* Expense Category Donut */}
            {summary.expenseBreakdown.length > 0 ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Expense Category Distribution
                </Text>
                <CategoryDonutChart
                  data={summary.expenseBreakdown}
                  currency={currency}
                />
              </View>
            ) : null}

            {/* Additional Insights */}
            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Spending Insights
              </Text>

              <View style={styles.insightRow}>
                <Text style={[styles.insightLabel, { color: theme.textSecondary }]}>
                  Average Daily Spending (This Month)
                </Text>
                <Text style={[styles.insightVal, { color: theme.text }]}>
                  {formatCurrency(summary.averageDailySpending, currency)}
                </Text>
              </View>

              <View style={styles.insightRow}>
                <Text style={[styles.insightLabel, { color: theme.textSecondary }]}>
                  Average Monthly Expenses
                </Text>
                <Text style={[styles.insightVal, { color: theme.text }]}>
                  {formatCurrency(summary.averageMonthlyExpense, currency)}
                </Text>
              </View>

              <View style={styles.insightRow}>
                <Text style={[styles.insightLabel, { color: theme.textSecondary }]}>
                  Highest Spending Category
                </Text>
                <Text style={[styles.insightVal, { color: theme.expense }]}>
                  {summary.highestSpendingCategory
                    ? `${summary.highestSpendingCategory.category} (${formatCurrency(
                        summary.highestSpendingCategory.amount,
                        currency
                      )})`
                    : "N/A"}
                </Text>
              </View>

              <View style={styles.insightRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Repeat size={14} color={theme.secondary} />
                  <Text
                    style={[styles.insightLabel, { color: theme.textSecondary }]}
                  >
                    Most Frequent Category
                  </Text>
                </View>
                <Text style={[styles.insightVal, { color: theme.text }]}>
                  {summary.mostFrequentExpenseCategory
                    ? `${summary.mostFrequentExpenseCategory.category} (${summary.mostFrequentExpenseCategory.count}x)`
                    : "N/A"}
                </Text>
              </View>
            </View>

            {/* Category Month-over-Month Changes */}
            {summary.categoryChanges.length > 0 ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Category Comparison (vs Last Month)
                </Text>
                {summary.categoryChanges.slice(0, 5).map((item) => (
                  <View key={item.category} style={styles.changeRow}>
                    <Text style={[styles.changeCat, { color: theme.text }]}>
                      {item.category}
                    </Text>
                    <Text
                      style={[
                        styles.changeDelta,
                        {
                          color:
                            item.delta > 0 ? theme.expense : theme.income,
                        },
                      ]}
                    >
                      {item.delta > 0 ? "+" : ""}
                      {formatCurrency(item.delta, currency)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Savings Progress */}
            {goals.length > 0 ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Overall Savings Progress
                </Text>
                <ProgressBar
                  percentage={summary.overallSavingsPct}
                  color={theme.secondary}
                  height={10}
                />
                <Text
                  style={[styles.statSub, { color: theme.textSecondary }]}
                >
                  {formatCurrency(summary.totalSavingsSaved, currency)} saved of{" "}
                  {formatCurrency(summary.totalSavingsTarget, currency)} target (
                  {summary.overallSavingsPct.toFixed(1)}%)
                </Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 36,
    gap: 14,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  statVal: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 2,
  },
  statSub: {
    fontSize: 11,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  insightRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  insightLabel: {
    fontSize: 13,
  },
  insightVal: {
    fontSize: 13,
    fontWeight: "700",
  },
  changeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  changeCat: {
    fontSize: 13,
    fontWeight: "600",
  },
  changeDelta: {
    fontSize: 13,
    fontWeight: "700",
  },
});
