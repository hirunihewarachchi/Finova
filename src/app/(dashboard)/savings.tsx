import { useState } from "react";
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
  CheckCircle2,
  Edit3,
  PiggyBank,
  Plus,
  PlusCircle,
  Trash2,
} from "lucide-react-native";
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { useAuth } from "@/hooks/useAuth";
import { useSavings } from "@/hooks/useSavings";
import { useTheme } from "@/hooks/useTheme";
import { sendLocalAlertNotification } from "@/service/notification.service";
import {
  contributeToSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  updateSavingsGoal,
} from "@/service/savings.service";
import type { SavingsGoal } from "@/types/finance";
import {
  formatCurrency,
  formatDate,
  parseISODateString,
  toISODateString,
} from "@/utils/format";

export default function SavingsScreen() {
  const { user, userProfile } = useAuth();
  const { theme } = useTheme();
  const currency = userProfile?.currency || "LKR";
  const { goals, loading } = useSavings();

  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [contribModalVisible, setContribModalVisible] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);

  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("0");
  const [targetDateStr, setTargetDateStr] = useState("");
  const [description, setDescription] = useState("");
  const [contribAmount, setContribAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const openCreateModal = () => {
    setEditingGoal(null);
    setName("");
    setTargetAmount("");
    setCurrentAmount("0");
    setTargetDateStr("");
    setDescription("");
    setGoalModalVisible(true);
  };

  const openEditModal = (g: SavingsGoal) => {
    setEditingGoal(g);
    setName(g.name);
    setTargetAmount(String(g.targetAmount));
    setCurrentAmount(String(g.currentAmount));
    setTargetDateStr(g.targetDate ? toISODateString(g.targetDate) : "");
    setDescription(g.description);
    setGoalModalVisible(true);
  };

  const handleSaveGoal = async () => {
    if (!user) return;
    const target = Number(targetAmount.replace(/,/g, ""));
    const current = Number(currentAmount.replace(/,/g, "") || "0");

    if (!name.trim()) {
      Alert.alert("Validation", "Please enter a goal name.");
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      Alert.alert("Validation", "Target amount must be greater than 0.");
      return;
    }
    if (!Number.isFinite(current) || current < 0) {
      Alert.alert("Validation", "Saved amount cannot be negative.");
      return;
    }

    const parsedDate =
      targetDateStr.trim() && /^\d{4}-\d{2}-\d{2}$/.test(targetDateStr.trim())
        ? parseISODateString(targetDateStr.trim())
        : null;

    try {
      setSaving(true);
      if (editingGoal) {
        await updateSavingsGoal(user.uid, editingGoal.id, {
          name: name.trim(),
          targetAmount: target,
          currentAmount: current,
          targetDate: parsedDate,
          description,
        });
      } else {
        await createSavingsGoal(user.uid, {
          name: name.trim(),
          targetAmount: target,
          currentAmount: current,
          targetDate: parsedDate,
          description,
        });
      }
      setGoalModalVisible(false);
    } catch (err: unknown) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Could not save goal."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleContribute = async () => {
    if (!user || !selectedGoal) return;
    const amt = Number(contribAmount.replace(/,/g, ""));
    if (!Number.isFinite(amt) || amt <= 0) {
      Alert.alert("Validation", "Enter a contribution amount greater than 0.");
      return;
    }

    try {
      setSaving(true);
      const newTotal = await contributeToSavingsGoal(user.uid, selectedGoal, amt);
      setContribModalVisible(false);
      setContribAmount("");

      if (
        userProfile?.notifications?.savingsMilestones &&
        newTotal >= selectedGoal.targetAmount
      ) {
        await sendLocalAlertNotification(
          "Savings Goal Reached!",
          `Congratulations! You completed "${selectedGoal.name}".`
        );
      }
    } catch (err: unknown) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Contribution failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (g: SavingsGoal) => {
    if (!user) return;
    Alert.alert("Delete Goal", `Delete "${g.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteSavingsGoal(user.uid, g.id);
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Savings Goals"
        subtitle="Track targets without moving money automatically"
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

      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.secondary}
            style={{ marginTop: 40 }}
          />
        ) : goals.length === 0 ? (
          <EmptyState
            icon={<PiggyBank size={26} color={theme.secondary} />}
            title="No savings goals yet"
            description="Create a savings goal for an emergency fund, education, or travel and record your progress."
            actionLabel="Create Savings Goal"
            onAction={openCreateModal}
          />
        ) : (
          goals.map((g) => {
            const pct =
              g.targetAmount > 0
                ? Math.min(100, (g.currentAmount / g.targetAmount) * 100)
                : 0;
            const remaining = Math.max(0, g.targetAmount - g.currentAmount);
            const isCompleted = g.currentAmount >= g.targetAmount;

            return (
              <View
                key={g.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.cardTitle, { color: theme.text }]}>
                        {g.name}
                      </Text>
                      {isCompleted ? (
                        <View
                          style={[
                            styles.badge,
                            { backgroundColor: theme.incomeBg },
                          ]}
                        >
                          <CheckCircle2 size={12} color={theme.income} />
                          <Text
                            style={[styles.badgeText, { color: theme.income }]}
                          >
                            Completed
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {g.targetDate ? (
                      <Text
                        style={[styles.subText, { color: theme.textSecondary }]}
                      >
                        Target Date: {formatDate(g.targetDate)}
                      </Text>
                    ) : null}
                    {g.description ? (
                      <Text
                        style={[styles.subText, { color: theme.textMuted }]}
                        numberOfLines={2}
                      >
                        {g.description}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.cardActions}>
                    <Pressable
                      onPress={() => openEditModal(g)}
                      style={[
                        styles.iconAction,
                        { backgroundColor: theme.surfaceAlt },
                      ]}
                    >
                      <Edit3 size={15} color={theme.primary} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleDelete(g)}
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
                  <Text style={[styles.savedText, { color: theme.secondary }]}>
                    Saved: {formatCurrency(g.currentAmount, currency)}
                  </Text>
                  <Text
                    style={[styles.targetText, { color: theme.textSecondary }]}
                  >
                    Goal: {formatCurrency(g.targetAmount, currency)}
                  </Text>
                </View>

                <ProgressBar
                  percentage={pct}
                  color={isCompleted ? theme.income : theme.secondary}
                  height={10}
                />

                <View style={styles.bottomRow}>
                  <Text
                    style={[styles.remText, { color: theme.textSecondary }]}
                  >
                    {isCompleted
                      ? "100% funded!"
                      : `${pct.toFixed(0)}% • ${formatCurrency(
                          remaining,
                          currency
                        )} remaining`}
                  </Text>

                  <Pressable
                    onPress={() => {
                      setSelectedGoal(g);
                      setContribAmount("");
                      setContribModalVisible(true);
                    }}
                    style={[
                      styles.contribBtn,
                      { backgroundColor: theme.secondaryLight },
                    ]}
                  >
                    <PlusCircle size={14} color={theme.secondary} />
                    <Text
                      style={[
                        styles.contribBtnText,
                        { color: theme.secondary },
                      ]}
                    >
                      Add Savings
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Goal Modal */}
      <Modal
        visible={goalModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setGoalModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {editingGoal ? "Edit Savings Goal" : "New Savings Goal"}
            </Text>

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Goal Name *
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
              placeholder="e.g., Emergency Fund"
              placeholderTextColor={theme.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Target Amount ({currency}) *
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
              placeholder="50000"
              placeholderTextColor={theme.textMuted}
              value={targetAmount}
              onChangeText={setTargetAmount}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Initial / Current Saved ({currency})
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
              placeholder="0"
              placeholderTextColor={theme.textMuted}
              value={currentAmount}
              onChangeText={setCurrentAmount}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Target Date (YYYY-MM-DD, Optional)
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
              placeholder="2027-06-30"
              placeholderTextColor={theme.textMuted}
              value={targetDateStr}
              onChangeText={setTargetDateStr}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Description (Optional)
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
              placeholder="Why this goal matters..."
              placeholderTextColor={theme.textMuted}
              value={description}
              onChangeText={setDescription}
            />

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setGoalModalVisible(false)}
                style={[styles.modalBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <Text style={[styles.modalBtnText, { color: theme.text }]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSaveGoal}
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

      {/* Contribution Modal */}
      <Modal
        visible={contribModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setContribModalVisible(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View
            style={[
              styles.contribModalCard,
              { backgroundColor: theme.surface },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              Add Contribution
            </Text>
            <Text style={[styles.subText, { color: theme.textSecondary }]}>
              Goal: {selectedGoal?.name}
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  color: theme.text,
                  marginTop: 10,
                },
              ]}
              placeholder={`Amount (${currency})`}
              placeholderTextColor={theme.textMuted}
              value={contribAmount}
              onChangeText={setContribAmount}
              keyboardType="decimal-pad"
            />
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setContribModalVisible(false)}
                style={[styles.modalBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <Text style={[styles.modalBtnText, { color: theme.text }]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={handleContribute}
                disabled={saving}
                style={[styles.modalBtn, { backgroundColor: theme.secondary }]}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>
                    Add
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
    gap: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  subText: {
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
  savedText: {
    fontSize: 13,
    fontWeight: "700",
  },
  targetText: {
    fontSize: 13,
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  remText: {
    fontSize: 12,
    fontWeight: "600",
  },
  contribBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  contribBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    gap: 6,
  },
  contribModalCard: {
    borderRadius: 20,
    padding: 22,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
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
