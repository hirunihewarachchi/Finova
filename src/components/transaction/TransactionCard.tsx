import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowDownLeft, ArrowUpRight, Receipt as ReceiptIcon } from "lucide-react-native";
import { getCategoryColor } from "@/constants/theme";
import { useTheme } from "@/hooks/useTheme";
import type { Transaction } from "@/types/finance";
import { formatCurrency, formatDate } from "@/utils/format";

interface TransactionCardProps {
  transaction: Transaction;
  currency?: string;
  onPress?: () => void;
}

export function TransactionCard({
  transaction,
  currency = "LKR",
  onPress,
}: TransactionCardProps) {
  const { theme } = useTheme();
  const isIncome = transaction.type === "income";
  const catColor = getCategoryColor(transaction.category);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: `${catColor}1A` }]}>
        {isIncome ? (
          <ArrowDownLeft size={20} color={catColor} />
        ) : (
          <ArrowUpRight size={20} color={catColor} />
        )}
      </View>

      <View style={styles.middle}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.title, { color: theme.text }]}
            numberOfLines={1}
          >
            {transaction.title}
          </Text>
          {transaction.receiptId ? (
            <ReceiptIcon size={13} color={theme.secondary} />
          ) : null}
        </View>
        <Text style={[styles.meta, { color: theme.textSecondary }]}>
          {transaction.category} • {formatDate(transaction.date)}
        </Text>
      </View>

      <View style={styles.right}>
        <Text
          style={[
            styles.amount,
            { color: isIncome ? theme.income : theme.expense },
          ]}
        >
          {isIncome ? "+" : "-"}
          {formatCurrency(transaction.amount, currency)}
        </Text>
        <Text style={[styles.method, { color: theme.textMuted }]}>
          {transaction.paymentMethod}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  middle: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  meta: {
    fontSize: 12,
    marginTop: 3,
  },
  right: {
    alignItems: "flex-end",
  },
  amount: {
    fontSize: 14,
    fontWeight: "700",
  },
  method: {
    fontSize: 11,
    marginTop: 3,
  },
});
