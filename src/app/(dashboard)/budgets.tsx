import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react-native";
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { EXPENSE_CATEGORIES, getCategoryColor } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useBudgets } from "@/hooks/useBudgets";
import { useTheme } from "@/hooks/useTheme";
import { useTransactions } from "@/hooks/useTransactions";
import {
  createBudget,
  deleteBudget,
  updateBudget,
} from "@/service/budget.service";
import { sendLocalAlertNotification } from "@/service/notification.service";
import type { BudgetWithProgress } from "@/types/finance";
import {
  formatCurrency,
  formatMonthLabel,
  getMonthKey,
} from "@/utils/format";

const BUDGET_CATEGORIES = ["Overall", ...EXPENSE_CATEGORIES];

export default function BudgetsScreen() {
  const { user, userProfile } = useAuth();
  const { theme } = useTheme();
  const currency = userProfile?.currency || "LKR";

  const { transactions } = useTransactions();
  const { budgetsWithProgress, loading } = useBudgets(transactions);

  const [selectedMonth, setSelectedMonth] = useState(getMonthKey());
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBudget, setEditingBudget] =
    useState<BudgetWithProgress | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Overall");
  const [limit, setLimit] = useState("");
  const [month, setMonth] = useState(getMonthKey());
  const [saving, setSaving] = useState(false);

  const monthBudgets = useMemo(
    () => budgetsWithProgress.filter((b) => b.month === selectedMonth),
    [budgetsWithProgress, selectedMonth]
  );

  const openCreateModal = () => {
    setEditingBudget(null);
    setName("");
    setCategory("Overall");
    setLimit("");
    setMonth(selectedMonth);
    setModalVisible(true);
  };

  const openEditModal = (b: BudgetWithProgress) => {
    setEditingBudget(b);
    setName(b.name);
    setCategory(b.category);
    setLimit(String(b.limit));
    setMonth(b.month);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!user) return;
    const numericLimit = Number(limit.replace(/,/g, ""));
    if (!name.trim()) {
      Alert.alert("Validation", "Please enter a budget name.");
      return;
    }
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      Alert.alert("Validation", "Please enter a valid limit greater than 0.");
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(month.trim())) {
      Alert.alert("Validation", "Month must be in YYYY-MM format.");
      return;
    }

    try {
      setSaving(true);
      if (editingBudget) {
        await updateBudget(user.uid, editingBudget.id, {
          name: name.trim(),
          category,
          limit: numericLimit,
          month: month.trim(),
        });
      } else {
        await createBudget(user.uid, {
          name: name.trim(),
          category,
          limit: numericLimit,
          month: month.trim(),
        });
      }
      setModalVisible(false);

      // Trigger local alert if newly saved budget is already >= 80% used
      const spent = transactions
        .filter(
          (t) =>
            t.type === "expense" &&
            getMonthKey(t.date) === month.trim() &&
            (category === "Overall" || t.category === category)
        )
        .reduce((s, t) => s + t.amount, 0);
      if (
        userProfile?.notifications?.budgetAlerts &&
        spent / numericLimit >= 0.8
      ) {
        await sendLocalAlertNotification(
          spent >= numericLimit ? "Budget Exceeded" : "Budget Warning",
          `${name.trim()} is at ${((spent / numericLimit) * 100).toFixed(0)}% of its limit.`
        );
      }
    } catch (err: unknown) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Could not save budget."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (b: BudgetWithProgress) => {
    if (!user) return;
    Alert.alert("Delete Budget", `Delete "${b.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteBudget(user.uid, b.id);
        },
      },
    ]);
  };

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(getMonthKey(d));
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Budgets"
        subtitle="Monthly & category spending limits"
        showBack
        rightElement={
          <Pressable
            onPress={openCreateModal}
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
          >
            <Plus size={20} color="#FFFFFF" />
          </Pressable>
        }
      />

      {/* Month Selector */}
      <View style={styles.monthBar}>
        <Pressable
          onPress={() => shiftMonth(-1)}
          style={[
            styles.monthStep,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.monthStepText, { color: theme.text }]}>‹</Text>
        </Pressable>
        <Text style={[styles.monthLabel, { color: theme.text }]}>
          {formatMonthLabel(selectedMonth)}
        </Text>
        <Pressable
          onPress={() => shiftMonth(1)}
          style={[
            styles.monthStep,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.monthStepText, { color: theme.text }]}>›</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.secondary}
            style={{ marginTop: 40 }}
          />
        ) : monthBudgets.length === 0 ? (
          <EmptyState
            icon={<Wallet size={26} color={theme.secondary} />}
            title="No budgets for this month"
            description="Set an overall monthly limit or category budgets (e.g., Food, Bills) to stay on track."
            actionLabel="Create Budget"
            onAction={openCreateModal}
          />
        ) : (
          monthBudgets.map((b) => {
            const barColor =
              b.status === "exceeded"
                ? theme.expense
                : b.status === "warning"
                ? theme.warning
                : getCategoryColor(b.category);

            return (
              <View
                key={b.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: theme.text }]}>
                      {b.name}
                    </Text>
                    <Text
                      style={[
                        styles.cardCategory,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Category: {b.category}
                    </Text>
                  </View>

                  <View style={styles.cardActions}>
                    <Pressable
                      onPress={() => openEditModal(b)}
                      style={[
                        styles.iconAction,
                        { backgroundColor: theme.surfaceAlt },
                      ]}
                    >
                      <Edit3 size={15} color={theme.primary} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleDelete(b)}
                      style={[
                        styles.iconAction,
                        { backgroundColor: theme.expenseBg },
                      ]}
                    >
                      <Trash2 size={15} color={theme.expense} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.amountsRow}>
                  <Text style={[styles.spentText, { color: theme.text }]}>
                    Spent: {formatCurrency(b.spent, currency)}
                  </Text>
                  <Text
                    style={[styles.limitText, { color: theme.textSecondary }]}
                  >
                    Limit: {formatCurrency(b.limit, currency)}
                  </Text>
                </View>

                <ProgressBar
                  percentage={b.percentage}
                  color={barColor}
                  height={10}
                />

                <View style={styles.statusRow}>
                  <View style={styles.statusLeft}>
                    {b.status === "exceeded" ? (
                      <AlertTriangle size={14} color={theme.expense} />
                    ) : b.status === "warning" ? (
                      <AlertTriangle size={14} color={theme.warning} />
                    ) : (
                      <CheckCircle2 size={14} color={theme.income} />
                    )}
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color:
                            b.status === "exceeded"
                              ? theme.expense
                              : b.status === "warning"
                              ? theme.warning
                              : theme.income,
                        },
                      ]}
                    >
                      {b.status === "exceeded"
                        ? `Exceeded by ${formatCurrency(
                            Math.abs(b.remaining),
                            currency
                          )}`
                        : b.status === "warning"
                        ? `Approaching limit (${b.percentage.toFixed(0)}%)`
                        : `${formatCurrency(b.remaining, currency)} remaining`}
                    </Text>
                  </View>
                  <Text style={[styles.pctText, { color: theme.textSecondary }]}>
                    {b.percentage.toFixed(0)}%
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalCard, { backgroundColor: theme.surface }]}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {editingBudget ? "Edit Budget" : "New Budget"}
            </Text>

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Budget Name *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              placeholder="e.g., Monthly Food Budget"
              placeholderTextColor={theme.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Spending Limit ({currency}) *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              placeholder="15000"
              placeholderTextColor={theme.textMuted}
              value={limit}
              onChangeText={setLimit}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Month (YYYY-MM) *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              placeholder="2026-12"
              placeholderTextColor={theme.textMuted}
              value={month}
              onChangeText={setMonth}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Category
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catStrip}
            >
              {BUDGET_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: active
                          ? theme.primary
                          : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? "#FFFFFF" : theme.text,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={[
                  styles.modalBtn,
                  { backgroundColor: theme.surfaceAlt },
                ]}
              >
                <Text style={[styles.modalBtnText, { color: theme.text }]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={saving}
                style={[styles.modalBtn, { backgroundColor: theme.primary }]}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>
                    Save
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  monthBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  monthStep: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  monthStepText: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 22,
  },
  monthLabel: {
    fontSize: 15,
    fontWeight: "700",
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    gap: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardCategory: {
    fontSize: 12,
    marginTop: 2,
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
  },
  iconAction: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  amountsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  spentText: {
    fontSize: 13,
    fontWeight: "700",
  },
  limitText: {
    fontSize: 13,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  pctText: {
    fontSize: 12,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
  },
  catStrip: {
    gap: 8,
    paddingVertical: 6,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
