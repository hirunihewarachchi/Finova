import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  ArrowUpDown,
  Plus,
  QrCode,
  ReceiptText,
  Search,
  X,
} from "lucide-react-native";
import { EmptyState } from "@/components/common/EmptyState";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { TransactionCard } from "@/components/transaction/TransactionCard";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useTransactions } from "@/hooks/useTransactions";
import { formatCurrency, getMonthKey } from "@/utils/format";

type TypeFilter = "all" | "income" | "expense";
type DateFilter = "all" | "month" | "30days";
type SortOption = "newest" | "oldest" | "highest" | "lowest";

export default function TransactionsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { userProfile } = useAuth();
  const currency = userProfile?.currency || "LKR";
  const { transactions, loading } = useTransactions();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [thirtyDaysAgo] = useState(
    () => Date.now() - 30 * 24 * 60 * 60 * 1000
  );

  const availableCategories = useMemo(() => {
    if (typeFilter === "income") return ["All", ...INCOME_CATEGORIES];
    if (typeFilter === "expense") return ["All", ...EXPENSE_CATEGORIES];
    return ["All", ...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  }, [typeFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const currentMonth = getMonthKey();

    const list = transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "All" && tx.category !== categoryFilter) {
        return false;
      }
      if (dateFilter === "month" && getMonthKey(tx.date) !== currentMonth) {
        return false;
      }
      if (dateFilter === "30days" && tx.date.getTime() < thirtyDaysAgo) {
        return false;
      }
      if (q) {
        const hay = `${tx.title} ${tx.category} ${tx.description} ${tx.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "newest") return b.date.getTime() - a.date.getTime();
      if (sortBy === "oldest") return a.date.getTime() - b.date.getTime();
      if (sortBy === "highest") return b.amount - a.amount;
      return a.amount - b.amount;
    });
  }, [transactions, search, typeFilter, categoryFilter, dateFilter, sortBy, thirtyDaysAgo]);

  const filteredTotals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filtered) {
      if (tx.type === "income") inc += tx.amount;
      else exp += tx.amount;
    }
    return { inc, exp };
  }, [filtered]);

  const cycleSort = () => {
    const order: SortOption[] = ["newest", "oldest", "highest", "lowest"];
    const nextIdx = (order.indexOf(sortBy) + 1) % order.length;
    setSortBy(order[nextIdx]);
  };

  const sortLabel =
    sortBy === "newest"
      ? "Newest"
      : sortBy === "oldest"
      ? "Oldest"
      : sortBy === "highest"
      ? "Highest"
      : "Lowest";

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Transactions"
        subtitle={`${filtered.length} record(s)`}
        rightElement={
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push("/(dashboard)/receipt-scanner")}
              style={[
                styles.iconBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <QrCode size={18} color={theme.secondary} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/(dashboard)/transaction/form")}
              style={[styles.addBtn, { backgroundColor: theme.primary }]}
            >
              <Plus size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        }
      />

      <View style={styles.controlsWrap}>
        {/* Search */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Search size={17} color={theme.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search title, category, method..."
            placeholderTextColor={theme.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")}>
              <X size={16} color={theme.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Type + Date + Sort Row */}
        <View style={styles.filterRow}>
          {(["all", "income", "expense"] as TypeFilter[]).map((t) => {
            const active = typeFilter === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  setTypeFilter(t);
                  setCategoryFilter("All");
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? "#FFFFFF" : theme.textSecondary },
                  ]}
                >
                  {t === "all" ? "All" : t === "income" ? "Income" : "Expense"}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            onPress={() =>
              setDateFilter((prev) =>
                prev === "all" ? "month" : prev === "month" ? "30days" : "all"
              )
            }
            style={[
              styles.chip,
              {
                backgroundColor:
                  dateFilter !== "all" ? theme.secondaryLight : theme.surface,
                borderColor:
                  dateFilter !== "all" ? theme.secondary : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    dateFilter !== "all"
                      ? theme.secondary
                      : theme.textSecondary,
                },
              ]}
            >
              {dateFilter === "all"
                ? "All Dates"
                : dateFilter === "month"
                ? "This Month"
                : "30 Days"}
            </Text>
          </Pressable>

          <Pressable
            onPress={cycleSort}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <ArrowUpDown size={12} color={theme.textSecondary} />
            <Text style={[styles.chipText, { color: theme.textSecondary }]}>
              {sortLabel}
            </Text>
          </Pressable>
        </View>

        {/* Category Filter Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catStrip}
        >
          {availableCategories.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategoryFilter(cat)}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: active ? theme.secondary : theme.surface,
                    borderColor: active ? theme.secondary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.catChipText,
                    { color: active ? "#FFFFFF" : theme.textSecondary },
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Filtered Totals Bar */}
        {filtered.length > 0 ? (
          <View
            style={[
              styles.totalsBar,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.totalText, { color: theme.income }]}>
              In: {formatCurrency(filteredTotals.inc, currency)}
            </Text>
            <Text style={[styles.totalText, { color: theme.expense }]}>
              Out: {formatCurrency(filteredTotals.exp, currency)}
            </Text>
          </View>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={theme.secondary}
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TransactionCard
              transaction={item}
              currency={currency}
              onPress={() =>
                router.push({
                  pathname: "/(dashboard)/transaction/form",
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<ReceiptText size={26} color={theme.secondary} />}
              title="No matching transactions"
              description="Try adjusting your filters or record a new transaction."
              actionLabel="Add Transaction"
              onAction={() => router.push("/(dashboard)/transaction/form")}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  controlsWrap: {
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 8,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  catStrip: {
    gap: 6,
    paddingVertical: 2,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  totalsBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  totalText: {
    fontSize: 12,
    fontWeight: "700",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 32,
  },
});
