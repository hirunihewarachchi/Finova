import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bot,
  MinusCircle,
  PiggyBank,
  PlusCircle,
  QrCode,
  ShieldCheck,
  Target,
  User as UserIcon,
  Wallet,
} from "lucide-react-native";
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { TransactionCard } from "@/components/transaction/TransactionCard";
import { getCategoryColor } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useBudgets } from "@/hooks/useBudgets";
import { useSavings } from "@/hooks/useSavings";
import { useTheme } from "@/hooks/useTheme";
import { useTransactions } from "@/hooks/useTransactions";
import { buildInAppNotifications } from "@/service/notification.service";
import { computeFinancialSummary } from "@/utils/analytics";
import { formatCurrency, getMonthKey } from "@/utils/format";

export default function HomeScreen() {
  const { user, userProfile } = useAuth();
  const { theme } = useTheme();
  const router = useRouter();

  const currency = userProfile?.currency || "LKR";
  const { transactions, loading: txLoading } = useTransactions();
  const { budgetsWithProgress } = useBudgets(transactions);
  const { goals } = useSavings();

  const currentMonthKey = getMonthKey();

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

  const currentMonthBudgets = useMemo(
    () => budgetsWithProgress.filter((b) => b.month === currentMonthKey),
    [budgetsWithProgress, currentMonthKey]
  );

  const overallBudget = currentMonthBudgets.find(
    (b) => b.category === "Overall"
  );
  const totalBudgetLimit = overallBudget
    ? overallBudget.limit
    : currentMonthBudgets.reduce((s, b) => s + b.limit, 0);
  const totalBudgetSpent = overallBudget
    ? overallBudget.spent
    : currentMonthBudgets.reduce((s, b) => s + b.spent, 0);
  const remainingMonthlyBudget = totalBudgetLimit - totalBudgetSpent;

  const notifications = useMemo(
    () =>
      buildInAppNotifications(
        currentMonthBudgets,
        goals,
        userProfile?.notifications,
        currency
      ),
    [currentMonthBudgets, goals, userProfile?.notifications, currency]
  );

  const recentTransactions = transactions.slice(0, 5);

  const quickActions = [
    {
      label: "Add Income",
      icon: <PlusCircle size={22} color={theme.income} />,
      bg: theme.incomeBg,
      onPress: () =>
        router.push({
          pathname: "/(dashboard)/transaction/form",
          params: { defaultType: "income" },
        }),
    },
    {
      label: "Add Expense",
      icon: <MinusCircle size={22} color={theme.expense} />,
      bg: theme.expenseBg,
      onPress: () =>
        router.push({
          pathname: "/(dashboard)/transaction/form",
          params: { defaultType: "expense" },
        }),
    },
    {
      label: "Scan Receipt",
      icon: <QrCode size={22} color={theme.secondary} />,
      bg: theme.secondaryLight,
      onPress: () => router.push("/(dashboard)/receipt-scanner"),
    },
    {
      label: "Analytics",
      icon: <BarChart3 size={22} color={theme.info} />,
      bg: theme.infoBg,
      onPress: () => router.push("/(dashboard)/analytics"),
    },
    {
      label: "Budgets",
      icon: <Wallet size={22} color={theme.warning} />,
      bg: theme.warningBg,
      onPress: () => router.push("/(dashboard)/budgets"),
    },
    {
      label: "AI Assistant",
      icon: <Bot size={22} color={theme.primary} />,
      bg: theme.surfaceAlt,
      onPress: () => router.push("/(dashboard)/ai-assistant"),
    },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: theme.textSecondary }]}>
            Welcome back,
          </Text>
          <Text style={[styles.username, { color: theme.text }]}>
            {userProfile?.name || user?.displayName || "User"}
          </Text>
        </View>

        <Pressable
          style={[
            styles.profileBtn,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          onPress={() => router.push("/(dashboard)/profile")}
        >
          <UserIcon size={20} color={theme.primary} />
        </Pressable>
      </View>

      {/* In-App Alerts */}
      {notifications.length > 0 ? (
        <Pressable
          style={[
            styles.alertBanner,
            {
              backgroundColor:
                notifications[0].type === "danger"
                  ? theme.expenseBg
                  : notifications[0].type === "warning"
                  ? theme.warningBg
                  : theme.infoBg,
            },
          ]}
          onPress={() => {
            if (notifications[0].route) {
              router.push(notifications[0].route as never);
            }
          }}
        >
          <AlertTriangle
            size={18}
            color={
              notifications[0].type === "danger"
                ? theme.expense
                : notifications[0].type === "warning"
                ? theme.warning
                : theme.info
            }
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.alertTitle, { color: theme.text }]}>
              {notifications[0].title}
            </Text>
            <Text style={[styles.alertMsg, { color: theme.textSecondary }]}>
              {notifications[0].message}
            </Text>
          </View>
        </Pressable>
      ) : null}

      {/* Balance Hero Card */}
      <View style={[styles.balanceCard, { backgroundColor: theme.primary }]}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.balanceAmount}>
          {formatCurrency(summary.totalBalance, currency)}
        </Text>
        <View style={styles.balanceDivider} />
        <View style={styles.balanceMetaRow}>
          <View>
            <Text style={styles.balanceMetaLabel}>This Month Spending</Text>
            <Text style={styles.balanceMetaValue}>
              {formatCurrency(summary.currentMonthExpense, currency)}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.balanceMetaLabel}>Remaining Budget</Text>
            <Text style={styles.balanceMetaValue}>
              {totalBudgetLimit > 0
                ? formatCurrency(remainingMonthlyBudget, currency)
                : "Not set"}
            </Text>
          </View>
        </View>
      </View>

      {/* Income & Expenses Row */}
      <View style={styles.summaryRow}>
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={[styles.miniIcon, { backgroundColor: theme.incomeBg }]}>
            <ArrowDownLeft size={18} color={theme.income} />
          </View>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            Total Income
          </Text>
          <Text style={[styles.summaryAmount, { color: theme.income }]}>
            {formatCurrency(summary.totalIncome, currency)}
          </Text>
        </View>

        <View
          style={[
            styles.summaryCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={[styles.miniIcon, { backgroundColor: theme.expenseBg }]}>
            <ArrowUpRight size={18} color={theme.expense} />
          </View>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            Total Expenses
          </Text>
          <Text style={[styles.summaryAmount, { color: theme.expense }]}>
            {formatCurrency(summary.totalExpenses, currency)}
          </Text>
        </View>
      </View>

      {/* Quick Actions Grid (6 actions) */}
      <Text style={[styles.sectionTitle, { color: theme.text }]}>
        Quick Actions
      </Text>
      <View style={styles.actionsGrid}>
        {quickActions.map((action) => (
          <Pressable
            key={action.label}
            style={[
              styles.actionCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            onPress={action.onPress}
          >
            <View style={[styles.actionIconBox, { backgroundColor: action.bg }]}>
              {action.icon}
            </View>
            <Text style={[styles.actionLabel, { color: theme.text }]}>
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Savings & Financial Health Row */}
      <View style={styles.summaryRow}>
        <Pressable
          style={[
            styles.overviewCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          onPress={() => router.push("/(dashboard)/savings")}
        >
          <View style={styles.overviewHeader}>
            <PiggyBank size={18} color={theme.secondary} />
            <Text style={[styles.overviewTitle, { color: theme.text }]}>
              Savings Goals
            </Text>
          </View>
          <Text style={[styles.overviewVal, { color: theme.text }]}>
            {summary.overallSavingsPct.toFixed(0)}%
          </Text>
          <ProgressBar
            percentage={summary.overallSavingsPct}
            color={theme.secondary}
            height={6}
          />
          <Text style={[styles.overviewSub, { color: theme.textSecondary }]}>
            {goals.length > 0
              ? `${formatCurrency(summary.totalSavingsSaved, currency)} saved`
              : "Tap to create a goal"}
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.overviewCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          onPress={() => router.push("/(dashboard)/ai-assistant")}
        >
          <View style={styles.overviewHeader}>
            <ShieldCheck size={18} color={theme.primary} />
            <Text style={[styles.overviewTitle, { color: theme.text }]}>
              Health Score
            </Text>
          </View>
          <Text style={[styles.overviewVal, { color: theme.text }]}>
            {transactions.length > 0 ? `${summary.healthScore}/100` : "--"}
          </Text>
          <ProgressBar
            percentage={summary.healthScore}
            color={
              summary.healthScore >= 70
                ? theme.income
                : summary.healthScore >= 40
                ? theme.warning
                : theme.expense
            }
            height={6}
          />
          <Text
            style={[styles.overviewSub, { color: theme.textSecondary }]}
            numberOfLines={1}
          >
            {transactions.length > 0 ? "Tap for AI insights" : "Add data to score"}
          </Text>
        </Pressable>
      </View>

      {/* Expense Category Breakdown */}
      {summary.expenseBreakdown.length > 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Expense Breakdown
            </Text>
            <Pressable onPress={() => router.push("/(dashboard)/analytics")}>
              <Text style={[styles.seeAll, { color: theme.secondary }]}>
                Details
              </Text>
            </Pressable>
          </View>

          {summary.expenseBreakdown.slice(0, 4).map((cat) => (
            <View key={cat.category} style={styles.catRow}>
              <View style={styles.catTop}>
                <Text style={[styles.catName, { color: theme.text }]}>
                  {cat.category}
                </Text>
                <Text style={[styles.catAmt, { color: theme.textSecondary }]}>
                  {formatCurrency(cat.amount, currency)} (
                  {cat.percentage.toFixed(0)}%)
                </Text>
              </View>
              <ProgressBar
                percentage={cat.percentage}
                color={getCategoryColor(cat.category)}
                height={6}
              />
            </View>
          ))}
        </View>
      ) : null}

      {/* Recent Transactions */}
      <View style={styles.recentHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Recent Transactions
        </Text>
        <Pressable onPress={() => router.push("/(dashboard)/transaction")}>
          <Text style={[styles.seeAll, { color: theme.secondary }]}>
            See All
          </Text>
        </Pressable>
      </View>

      {txLoading ? (
        <ActivityIndicator
          size="small"
          color={theme.secondary}
          style={{ marginVertical: 20 }}
        />
      ) : recentTransactions.length === 0 ? (
        <EmptyState
          icon={<Target size={26} color={theme.secondary} />}
          title="No transactions yet"
          description="Record your first income, expense, or scan a receipt to unlock live FINOVA analytics and AI insights."
          actionLabel="Add First Transaction"
          onAction={() => router.push("/(dashboard)/transaction/form")}
        />
      ) : (
        recentTransactions.map((tx) => (
          <TransactionCard
            key={tx.id}
            transaction={tx}
            currency={currency}
            onPress={() =>
              router.push({
                pathname: "/(dashboard)/transaction/form",
                params: { id: tx.id },
              })
            }
          />
        ))
      )}

      <Text style={[styles.footer, { color: theme.textMuted }]}>
        FINOVA • AI-Powered Personal Finance ({currency})
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 32,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  greeting: {
    fontSize: 13,
  },
  username: {
    fontSize: 22,
    fontWeight: "800",
    marginTop: 2,
  },
  profileBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  alertMsg: {
    fontSize: 12,
    marginTop: 2,
  },
  balanceCard: {
    borderRadius: 20,
    padding: 22,
    marginBottom: 14,
  },
  balanceLabel: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "500",
  },
  balanceAmount: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 6,
  },
  balanceDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    marginVertical: 14,
  },
  balanceMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  balanceMetaLabel: {
    color: "#CBD5E1",
    fontSize: 11,
  },
  balanceMetaValue: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 3,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  miniIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 12,
  },
  summaryAmount: {
    fontSize: 15,
    fontWeight: "800",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  actionCard: {
    width: "31.3%",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  actionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  overviewCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  overviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  overviewTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  overviewVal: {
    fontSize: 20,
    fontWeight: "800",
  },
  overviewSub: {
    fontSize: 11,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  catRow: {
    gap: 6,
  },
  catTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  catName: {
    fontSize: 13,
    fontWeight: "600",
  },
  catAmt: {
    fontSize: 12,
  },
  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: "700",
  },
  footer: {
    textAlign: "center",
    fontSize: 11,
    marginTop: 20,
  },
});
