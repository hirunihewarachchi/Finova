import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Rect, Text as SvgText } from "react-native-svg";
import { getCategoryColor } from "@/constants/theme";
import { useTheme } from "@/hooks/useTheme";
import type { CategorySummary, MonthlyTrendPoint } from "@/utils/analytics";
import { formatCurrency, formatShortCurrency } from "@/utils/format";

export function IncomeExpenseBarChart({
  data,
  currency = "LKR",
}: {
  data: MonthlyTrendPoint[];
  currency?: string;
}) {
  const { theme } = useTheme();
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income, d.expense])
  );

  const chartHeight = 140;
  const chartWidth = 310;
  const groupWidth = chartWidth / Math.max(1, data.length);
  const barWidth = 14;

  return (
    <View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.income }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>
            Income
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.expense }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>
            Expense
          </Text>
        </View>
      </View>

      <Svg width="100%" height={chartHeight + 32} viewBox={`0 0 ${chartWidth} ${chartHeight + 32}`}>
        {data.map((point, idx) => {
          const xCenter = idx * groupWidth + groupWidth / 2;
          const incH = Math.max(2, (point.income / maxVal) * (chartHeight - 16));
          const expH = Math.max(2, (point.expense / maxVal) * (chartHeight - 16));

          return (
            <G key={point.monthKey}>
              <Rect
                x={xCenter - barWidth - 2}
                y={chartHeight - incH}
                width={barWidth}
                height={incH}
                rx={4}
                fill={theme.income}
              />
              <Rect
                x={xCenter + 2}
                y={chartHeight - expH}
                width={barWidth}
                height={expH}
                rx={4}
                fill={theme.expense}
              />
              <SvgText
                x={xCenter}
                y={chartHeight + 18}
                fontSize="11"
                fill={theme.textSecondary}
                textAnchor="middle"
              >
                {point.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      <View style={styles.axisHint}>
        <Text style={[styles.axisHintText, { color: theme.textMuted }]}>
          Peak: {formatShortCurrency(maxVal, currency)}
        </Text>
      </View>
    </View>
  );
}

export function CategoryDonutChart({
  data,
  currency = "LKR",
}: {
  data: CategorySummary[];
  currency?: string;
}) {
  const { theme } = useTheme();
  const total = data.reduce((s, item) => s + item.amount, 0);
  const size = 150;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;

  return (
    <View style={styles.donutContainer}>
      <View style={styles.donutSvgWrap}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={theme.surfaceAlt}
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {total > 0 &&
              data.map((item) => {
                const pct = item.amount / total;
                const strokeDasharray = `${pct * circumference} ${circumference}`;
                const strokeDashoffset = -cumulativePct * circumference;
                cumulativePct += pct;
                return (
                  <Circle
                    key={item.category}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={getCategoryColor(item.category)}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    fill="transparent"
                  />
                );
              })}
          </G>
        </Svg>
        <View style={styles.donutCenter}>
          <Text style={[styles.donutTotalLabel, { color: theme.textMuted }]}>
            Total
          </Text>
          <Text style={[styles.donutTotalVal, { color: theme.text }]}>
            {formatShortCurrency(total, currency)}
          </Text>
        </View>
      </View>

      <View style={styles.catList}>
        {data.slice(0, 6).map((item) => (
          <View key={item.category} style={styles.catRow}>
            <View style={styles.catLeft}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: getCategoryColor(item.category) },
                ]}
              />
              <Text
                style={[styles.catName, { color: theme.text }]}
                numberOfLines={1}
              >
                {item.category}
              </Text>
            </View>
            <Text style={[styles.catAmount, { color: theme.textSecondary }]}>
              {item.percentage.toFixed(0)}% • {formatCurrency(item.amount, currency)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: "600",
  },
  axisHint: {
    alignItems: "flex-end",
    marginTop: 4,
  },
  axisHintText: {
    fontSize: 11,
  },
  donutContainer: {
    alignItems: "center",
    gap: 16,
  },
  donutSvgWrap: {
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  donutCenter: {
    position: "absolute",
    alignItems: "center",
  },
  donutTotalLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  donutTotalVal: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },
  catList: {
    width: "100%",
    gap: 8,
  },
  catRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  catLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  catName: {
    fontSize: 13,
    fontWeight: "600",
  },
  catAmount: {
    fontSize: 12,
    fontWeight: "600",
  },
});
