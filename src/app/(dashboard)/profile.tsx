import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  Bell,
  Download,
  Lock,
  LogOut,
  Moon,
  Shield,
  Trash2,
  User as UserIcon,
} from "lucide-react-native";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useTransactions } from "@/hooks/useTransactions";
import {
  changeUserEmail,
  changeUserPassword,
  deleteUserAccountAndData,
  updateUserProfileData,
} from "@/service/auth.service";
import { requestNotificationPermission } from "@/service/notification.service";
import {
  escapeCsvCell,
  getFriendlyFirebaseError,
  toISODateString,
} from "@/utils/format";

export default function ProfileScreen() {
  const { user, userProfile, logout, refreshProfile } = useAuth();
  const { theme, isDark, setThemePreference } = useTheme();
  const { transactions } = useTransactions();

  const [nameInput, setNameInput] = useState(
    userProfile?.name || user?.displayName || ""
  );
  const [savingName, setSavingName] = useState(false);

  const [securityModal, setSecurityModal] = useState<
    "password" | "email" | "delete" | null
  >(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newValue, setNewValue] = useState("");
  const [securityLoading, setSecurityLoading] = useState(false);

  const handleSaveName = async () => {
    if (!user || !nameInput.trim()) return;
    try {
      setSavingName(true);
      await updateUserProfileData(user.uid, { name: nameInput.trim() });
      await refreshProfile();
      Alert.alert("Saved", "Display name updated.");
    } catch (err) {
      Alert.alert("Error", getFriendlyFirebaseError(err));
    } finally {
      setSavingName(false);
    }
  };

  const toggleNotification = async (
    key: "budgetAlerts" | "savingsMilestones" | "monthlyReports" | "spendingReminders",
    value: boolean
  ) => {
    if (!user || !userProfile) return;
    if (value) {
      await requestNotificationPermission();
    }
    const next = { ...userProfile.notifications, [key]: value };
    await updateUserProfileData(user.uid, { notifications: next });
    await refreshProfile();
  };

  const toggleAIConsent = async (value: boolean) => {
    if (!user) return;
    await updateUserProfileData(user.uid, { aiConsent: value });
    await refreshProfile();
  };

  const handleExportCSV = async () => {
    if (transactions.length === 0) {
      Alert.alert("No Data", "You have no transactions to export.");
      return;
    }

    try {
      const header = "Date,Title,Type,Category,Amount,Payment Method,Description\n";
      const rows = transactions
        .map((tx) =>
          [
            toISODateString(tx.date),
            escapeCsvCell(tx.title),
            tx.type,
            escapeCsvCell(tx.category),
            tx.amount,
            escapeCsvCell(tx.paymentMethod),
            escapeCsvCell(tx.description),
          ].join(",")
        )
        .join("\n");

      const csv = header + rows;
      const file = new FileSystem.File(
        FileSystem.Paths.document,
        `finova_transactions_${toISODateString(new Date())}.csv`
      );
      file.write(csv);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: "text/csv",
          dialogTitle: "Export FINOVA Transactions",
        });
      } else {
        Alert.alert("Exported", `CSV saved to ${file.uri}`);
      }
    } catch (err: unknown) {
      Alert.alert(
        "Export Error",
        err instanceof Error ? err.message : "Could not export CSV."
      );
    }
  };

  const handleSecuritySubmit = async () => {
    if (!currentPassword) {
      Alert.alert("Required", "Please enter your current password.");
      return;
    }

    try {
      setSecurityLoading(true);
      if (securityModal === "password") {
        if (newValue.length < 6) {
          Alert.alert("Validation", "New password must be at least 6 chars.");
          return;
        }
        await changeUserPassword(currentPassword, newValue);
        Alert.alert("Success", "Password updated successfully.");
      } else if (securityModal === "email") {
        if (!/^\S+@\S+\.\S+$/.test(newValue.trim())) {
          Alert.alert("Validation", "Enter a valid new email address.");
          return;
        }
        await changeUserEmail(currentPassword, newValue);
        Alert.alert(
          "Verification Sent",
          "Check your new email inbox to verify and complete the email update."
        );
      } else if (securityModal === "delete") {
        await deleteUserAccountAndData(currentPassword);
        return;
      }
      setSecurityModal(null);
      setCurrentPassword("");
      setNewValue("");
    } catch (err) {
      Alert.alert("Error", getFriendlyFirebaseError(err));
    } finally {
      setSecurityLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Log Out", "Sign out of your FINOVA account?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: () => logout(),
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Profile & Settings" />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Account Info */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowHeader}>
            <UserIcon size={18} color={theme.primary} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Account Details
            </Text>
          </View>
          <Text style={[styles.emailText, { color: theme.textSecondary }]}>
            {user?.email} • Currency: {userProfile?.currency || "LKR"}
          </Text>
          <View style={styles.nameRow}>
            <TextInput
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Full Name"
              placeholderTextColor={theme.textMuted}
            />
            <Pressable
              onPress={handleSaveName}
              disabled={savingName}
              style={[styles.saveSmallBtn, { backgroundColor: theme.primary }]}
            >
              {savingName ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveSmallText}>Save</Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={styles.rowHeader}>
              <Moon size={18} color={theme.secondary} />
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Dark Mode
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={(val) =>
                setThemePreference(val ? "dark" : "light")
              }
            />
          </View>
        </View>

        {/* Notifications */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowHeader}>
            <Bell size={18} color={theme.warning} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Notifications
            </Text>
          </View>

          {(
            [
              { key: "budgetAlerts", label: "Budget Warning & Exceeded Alerts" },
              { key: "savingsMilestones", label: "Savings Goal Milestones" },
              { key: "monthlyReports", label: "Monthly Report Reminders" },
              { key: "spendingReminders", label: "Spending Review Reminders" },
            ] as const
          ).map((item) => (
            <View key={item.key} style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: theme.text }]}>
                {item.label}
              </Text>
              <Switch
                value={userProfile?.notifications?.[item.key] ?? true}
                onValueChange={(val) => toggleNotification(item.key, val)}
              />
            </View>
          ))}
        </View>

        {/* Privacy & Data */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowHeader}>
            <Shield size={18} color={theme.info} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Data Privacy & AI
            </Text>
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: theme.text, flex: 1 }]}>
              Allow Gemini AI Processing (Financial summaries & receipt OCR)
            </Text>
            <Switch
              value={Boolean(userProfile?.aiConsent)}
              onValueChange={toggleAIConsent}
            />
          </View>

          <Pressable
            onPress={handleExportCSV}
            style={[styles.actionRowBtn, { backgroundColor: theme.surfaceAlt }]}
          >
            <Download size={16} color={theme.primary} />
            <Text style={[styles.actionRowText, { color: theme.text }]}>
              Export Transactions (CSV)
            </Text>
          </Pressable>
        </View>

        {/* Security & Account */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowHeader}>
            <Lock size={18} color={theme.primary} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Security & Account
            </Text>
          </View>

          <Pressable
            onPress={() => {
              setCurrentPassword("");
              setNewValue("");
              setSecurityModal("password");
            }}
            style={[styles.actionRowBtn, { backgroundColor: theme.surfaceAlt }]}
          >
            <Text style={[styles.actionRowText, { color: theme.text }]}>
              Change Password
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setCurrentPassword("");
              setNewValue("");
              setSecurityModal("email");
            }}
            style={[styles.actionRowBtn, { backgroundColor: theme.surfaceAlt }]}
          >
            <Text style={[styles.actionRowText, { color: theme.text }]}>
              Update Email Address
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setCurrentPassword("");
              setNewValue("");
              setSecurityModal("delete");
            }}
            style={[styles.actionRowBtn, { backgroundColor: theme.expenseBg }]}
          >
            <Trash2 size={16} color={theme.expense} />
            <Text style={[styles.actionRowText, { color: theme.expense }]}>
              Delete Account & All Data
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={handleLogout}
          style={[styles.logoutBtn, { borderColor: theme.expense }]}
        >
          <LogOut size={18} color={theme.expense} />
          <Text style={[styles.logoutText, { color: theme.expense }]}>
            Log Out
          </Text>
        </Pressable>
      </ScrollView>

      {/* Security Re-authentication Modal */}
      <Modal
        visible={securityModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSecurityModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {securityModal === "password"
                ? "Change Password"
                : securityModal === "email"
                ? "Update Email"
                : "Delete Account Permanently"}
            </Text>
            <Text style={[styles.emailText, { color: theme.textSecondary }]}>
              Enter your current password to verify your identity.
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
              placeholder="Current Password"
              placeholderTextColor={theme.textMuted}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
            />

            {securityModal !== "delete" ? (
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                placeholder={
                  securityModal === "password"
                    ? "New Password (min 6 chars)"
                    : "New Email Address"
                }
                placeholderTextColor={theme.textMuted}
                value={newValue}
                onChangeText={setNewValue}
                secureTextEntry={securityModal === "password"}
                autoCapitalize="none"
              />
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setSecurityModal(null)}
                style={[styles.modalBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <Text style={{ color: theme.text, fontWeight: "700" }}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSecuritySubmit}
                disabled={securityLoading}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor:
                      securityModal === "delete"
                        ? theme.expense
                        : theme.primary,
                  },
                ]}
              >
                {securityLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
                    Confirm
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
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  rowHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  emailText: { fontSize: 13 },
  nameRow: { flexDirection: "row", gap: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
  },
  saveSmallBtn: {
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  saveSmallText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  switchLabel: { fontSize: 13, fontWeight: "500" },
  actionRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 13,
    borderRadius: 12,
  },
  actionRowText: { fontSize: 13, fontWeight: "700" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  logoutText: { fontSize: 15, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { borderRadius: 20, padding: 20, gap: 12 },
  modalTitle: { fontSize: 17, fontWeight: "800" },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 6 },
  modalBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
});
