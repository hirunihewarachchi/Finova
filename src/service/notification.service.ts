import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type {
  BudgetWithProgress,
  InAppNotification,
  NotificationPreferences,
  SavingsGoal,
} from "@/types/finance";
import { formatCurrency } from "@/utils/format";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === "granted";
}

export async function sendLocalAlertNotification(
  title: string,
  body: string
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // Ignore notification scheduling errors on unsupported simulators
  }
}

export function buildInAppNotifications(
  budgets: BudgetWithProgress[],
  savingsGoals: SavingsGoal[],
  prefs: NotificationPreferences | undefined,
  currency = "LKR"
): InAppNotification[] {
  const alerts: InAppNotification[] = [];
  const p = prefs || {
    budgetAlerts: true,
    savingsMilestones: true,
    monthlyReports: true,
    spendingReminders: true,
  };

  if (p.budgetAlerts) {
    for (const b of budgets) {
      if (b.status === "exceeded") {
        alerts.push({
          id: `budget-exceeded-${b.id}`,
          title: `Budget Exceeded: ${b.name}`,
          message: `You spent ${formatCurrency(b.spent, currency)} of your ${formatCurrency(b.limit, currency)} limit.`,
          type: "danger",
          route: "/(dashboard)/budgets",
        });
      } else if (b.status === "warning") {
        alerts.push({
          id: `budget-warn-${b.id}`,
          title: `Budget Nearly Exhausted: ${b.name}`,
          message: `${b.percentage.toFixed(0)}% used. ${formatCurrency(b.remaining, currency)} remaining.`,
          type: "warning",
          route: "/(dashboard)/budgets",
        });
      }
    }
  }

  if (p.savingsMilestones) {
    for (const g of savingsGoals) {
      const pct =
        g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
      if (pct >= 100) {
        alerts.push({
          id: `goal-done-${g.id}`,
          title: `Goal Reached: ${g.name}`,
          message: `You reached ${formatCurrency(g.targetAmount, currency)}!`,
          type: "success",
          route: "/(dashboard)/savings",
        });
      } else if (pct >= 75) {
        alerts.push({
          id: `goal-near-${g.id}`,
          title: `Savings Milestone: ${g.name}`,
          message: `${pct.toFixed(0)}% funded! Only ${formatCurrency(g.targetAmount - g.currentAmount, currency)} left.`,
          type: "info",
          route: "/(dashboard)/savings",
        });
      }
    }
  }

  return alerts;
}
