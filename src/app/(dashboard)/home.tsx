
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from "react-native";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "expo-router";

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.username}>
            {user?.displayName || "User"} 👋
          </Text>
        </View>

        <Pressable
          style={styles.profileButton}
          onPress={() => router.push("/(dashboard)/profile")}
        >
          <Text style={styles.profileIcon}>👤</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>My Balance</Text>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.balanceAmount}>LKR 0.00</Text>
        <Text style={styles.balanceNote}>
          Your financial overview
        </Text>
      </View>

      <View style={styles.summaryContainer}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryIcon}>↗</Text>
          <Text style={styles.summaryLabel}>Income</Text>
          <Text style={styles.incomeAmount}>LKR 0.00</Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryIcon}>↘</Text>
          <Text style={styles.summaryLabel}>Expenses</Text>
          <Text style={styles.expenseAmount}>LKR 0.00</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <View style={styles.actionsContainer}>
        <Pressable
          style={styles.actionCard}
          onPress={() => router.push("/(dashboard)/transaction/form")}
        >
          <Text style={styles.actionIcon}>＋</Text>
          <Text style={styles.actionText}>Add Transaction</Text>
        </Pressable>

        <Pressable
          style={styles.actionCard}
          onPress={() => router.push("/(dashboard)/analytics")}
        >
          <Text style={styles.actionIcon}>▥</Text>
          <Text style={styles.actionText}>Analytics</Text>
        </Pressable>

        <Pressable
          style={styles.actionCard}
          onPress={() => router.push("/(dashboard)/ai-assistant")}
        >
          <Text style={styles.actionIcon}>✦</Text>
          <Text style={styles.actionText}>AI Assistant</Text>
        </Pressable>
      </View>

      <View style={styles.recentHeader}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <Pressable
          onPress={() => router.push("/(dashboard)/transaction")}
        >
          <Text style={styles.seeAll}>See All</Text>
        </Pressable>
      </View>

      <View style={styles.emptyCard}>
        <Text style={styles.emptyIcon}>💳</Text>
        <Text style={styles.emptyTitle}>No transactions yet</Text>
        <Text style={styles.emptyText}>
          Start tracking your income and expenses.
        </Text>
      </View>

      <Text style={styles.footer}>
        FINOVA • Smart Personal Finance
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
    padding: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 35,
    marginBottom: 30,
  },
  greeting: {
    color: "#777777",
    fontSize: 15,
  },
  username: {
    color: "#171717",
    fontSize: 23,
    fontWeight: "bold",
    marginTop: 4,
  },
  profileButton: {
    backgroundColor: "#FFFFFF",
    width: 45,
    height: 45,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
  },
  profileIcon: {
    fontSize: 22,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#171717",
    marginBottom: 15,
  },
  balanceCard: {
    backgroundColor: "#171717",
    padding: 25,
    borderRadius: 18,
    marginBottom: 20,
  },
  balanceLabel: {
    color: "#CCCCCC",
    fontSize: 14,
  },
  balanceAmount: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "bold",
    marginTop: 12,
  },
  balanceNote: {
    color: "#AAAAAA",
    fontSize: 12,
    marginTop: 10,
  },
  summaryContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 30,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 15,
  },
  summaryIcon: {
    fontSize: 22,
    color: "#777777",
    marginBottom: 10,
  },
  summaryLabel: {
    color: "#777777",
    fontSize: 13,
  },
  incomeAmount: {
    color: "#16834A",
    fontWeight: "bold",
    fontSize: 16,
    marginTop: 8,
  },
  expenseAmount: {
    color: "#D71920",
    fontWeight: "bold",
    fontSize: 16,
    marginTop: 8,
  },
  actionsContainer: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 30,
  },
  actionCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 14,
    alignItems: "center",
    minHeight: 100,
    justifyContent: "center",
  },
  actionIcon: {
    fontSize: 25,
    color: "#D71920",
    marginBottom: 8,
  },
  actionText: {
    fontSize: 11,
    color: "#171717",
    fontWeight: "600",
    textAlign: "center",
  },
  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  seeAll: {
    color: "#D71920",
    fontWeight: "600",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 25,
    borderRadius: 15,
    alignItems: "center",
    marginBottom: 25,
  },
  emptyIcon: {
    fontSize: 35,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#171717",
  },
  emptyText: {
    fontSize: 13,
    color: "#888888",
    marginTop: 7,
    textAlign: "center",
  },
  footer: {
    textAlign: "center",
    color: "#999999",
    fontSize: 11,
    marginBottom: 25,
  },
});
