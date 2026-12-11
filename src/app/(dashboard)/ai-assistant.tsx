import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Bot,
  FileText,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react-native";
import { ProgressBar } from "@/components/common/ProgressBar";
import { ScreenHeader } from "@/components/common/ScreenHeader";
import { useAuth } from "@/hooks/useAuth";
import { useBudgets } from "@/hooks/useBudgets";
import { useSavings } from "@/hooks/useSavings";
import { useTheme } from "@/hooks/useTheme";
import { useTransactions } from "@/hooks/useTransactions";
import {
  askFinancialAssistant,
  buildFinancialAIContext,
  generateMonthlyAIReport,
  getAIReports,
  saveAIReport,
} from "@/service/ai.service";
import { updateUserProfileData } from "@/service/auth.service";
import type { AIChatMessage, AIReport } from "@/types/finance";
import { computeFinancialSummary } from "@/utils/analytics";
import { formatCurrency, formatMonthLabel, getMonthKey } from "@/utils/format";

type AITab = "chat" | "insights" | "reports";

const SUGGESTED_PROMPTS = [
  "How much did I spend this month?",
  "What is my highest spending category?",
  "How much budget do I have remaining?",
  "Summarize my financial activities",
  "Suggest ways to organize my spending",
];

export default function AIAssistantScreen() {
  const { user, userProfile, refreshProfile } = useAuth();
  const { theme } = useTheme();
  const currency = userProfile?.currency || "LKR";

  const { transactions } = useTransactions();
  const { budgetsWithProgress } = useBudgets(transactions);
  const { goals } = useSavings();

  const currentMonth = getMonthKey();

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
    () => budgetsWithProgress.filter((b) => b.month === currentMonth),
    [budgetsWithProgress, currentMonth]
  );

  const aiContext = useMemo(
    () =>
      buildFinancialAIContext(
        currency,
        currentMonth,
        summary,
        currentMonthBudgets,
        goals,
        transactions
      ),
    [currency, currentMonth, summary, currentMonthBudgets, goals, transactions]
  );

  const [activeTab, setActiveTab] = useState<AITab>("chat");
  const [question, setQuestion] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<AIChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I am FINOVA AI. Ask me about your spending, budgets, savings goals, or financial health based on your real Firestore records.",
      timestamp: new Date(),
    },
  ]);

  const [reports, setReports] = useState<AIReport[]>([]);
  const [generatingReport, setGeneratingReport] = useState(false);

  useEffect(() => {
    if (!user) return;
    getAIReports(user.uid)
      .then(setReports)
      .catch(() => {
        // Ignore initial report load failure
      });
  }, [user]);

  const grantConsent = async () => {
    if (!user) return;
    try {
      await updateUserProfileData(user.uid, { aiConsent: true });
      await refreshProfile();
    } catch (err: unknown) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Could not save consent."
      );
    }
  };

  const handleSendQuestion = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || chatLoading) return;

    if (!userProfile?.aiConsent) {
      Alert.alert(
        "Consent Required",
        "Please grant AI data processing consent below before sending questions."
      );
      return;
    }

    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!promptText) setQuestion("");

    try {
      setChatLoading(true);
      const history = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const answer = await askFinancialAssistant(q, aiContext, history);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: answer,
          timestamp: new Date(),
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Unable to reach FINOVA AI right now.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!user) return;
    if (!userProfile?.aiConsent) {
      Alert.alert(
        "Consent Required",
        "Please grant AI data processing consent first."
      );
      return;
    }

    try {
      setGeneratingReport(true);
      const aiResult = await generateMonthlyAIReport(aiContext);

      const reportPayload: Omit<AIReport, "id" | "createdAt"> = {
        month: currentMonth,
        title: `${formatMonthLabel(currentMonth)} Financial Report`,
        summary: aiResult.summary,
        incomeTotal: summary.currentMonthIncome,
        expenseTotal: summary.currentMonthExpense,
        netCashFlow: summary.currentMonthNet,
        topCategories: summary.expenseBreakdown.slice(0, 5).map((c) => ({
          category: c.category,
          amount: c.amount,
          percentage: Number(c.percentage.toFixed(1)),
        })),
        budgetPerformance: aiResult.budgetPerformance,
        savingsProgress: aiResult.savingsProgress,
        observations: aiResult.observations,
        recommendations: aiResult.recommendations,
        healthScore: summary.healthScore,
        healthExplanation: summary.healthExplanation,
      };

      const id = await saveAIReport(user.uid, reportPayload);
      const saved: AIReport = {
        ...reportPayload,
        id,
        createdAt: new Date(),
      };
      setReports((prev) => [saved, ...prev]);
    } catch (err: unknown) {
      Alert.alert(
        "Report Error",
        err instanceof Error ? err.message : "Could not generate report."
      );
    } finally {
      setGeneratingReport(false);
    }
  };

  const shareReport = async (r: AIReport) => {
    const text = [
      `FINOVA — ${r.title}`,
      `Income: ${formatCurrency(r.incomeTotal, currency)}`,
      `Expenses: ${formatCurrency(r.expenseTotal, currency)}`,
      `Net Cash Flow: ${formatCurrency(r.netCashFlow, currency)}`,
      `Health Score: ${r.healthScore}/100`,
      "",
      `Summary: ${r.summary}`,
      "",
      "Observations:",
      ...r.observations.map((o) => `• ${o}`),
      "",
      "Recommendations:",
      ...r.recommendations.map((rec) => `• ${rec}`),
    ].join("\n");

    await Share.share({ message: text });
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="AI Assistant"
        subtitle="Powered by Gemini via secure Cloud Functions"
      />

      {/* Consent Gate */}
      {!userProfile?.aiConsent ? (
        <View style={styles.consentWrap}>
          <View
            style={[
              styles.consentCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <ShieldAlert size={28} color={theme.warning} />
            <Text style={[styles.consentTitle, { color: theme.text }]}>
              AI Privacy & Data Consent
            </Text>
            <Text
              style={[styles.consentDesc, { color: theme.textSecondary }]}
            >
              FINOVA calculates all totals locally/on Firebase, and only sends
              relevant anonymized spending summaries to Google Gemini via secure
              Firebase Cloud Functions when you request AI assistance.
            </Text>
            <Pressable
              onPress={grantConsent}
              style={[styles.consentBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.consentBtnText}>
                I Agree — Enable FINOVA AI
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Sub-navigation Tabs */}
      <View style={styles.tabRow}>
        {(
          [
            { key: "chat", label: "Chatbot" },
            { key: "insights", label: "Health & Forecast" },
            { key: "reports", label: "Monthly Reports" },
          ] as { key: AITab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? theme.primary : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? "#FFFFFF" : theme.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* CHATBOT TAB */}
      {activeTab === "chat" ? (
        <View style={{ flex: 1 }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.chatContent}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.promptStrip}
            >
              {SUGGESTED_PROMPTS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => handleSendQuestion(p)}
                  style={[
                    styles.promptChip,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Sparkles size={12} color={theme.secondary} />
                  <Text style={[styles.promptText, { color: theme.text }]}>
                    {p}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {messages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.bubble,
                  m.role === "user"
                    ? [styles.userBubble, { backgroundColor: theme.primary }]
                    : [
                        styles.aiBubble,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                        },
                      ],
                ]}
              >
                {m.role === "assistant" ? (
                  <View style={styles.aiHeader}>
                    <Bot size={14} color={theme.secondary} />
                    <Text
                      style={[styles.aiLabel, { color: theme.secondary }]}
                    >
                      FINOVA AI
                    </Text>
                  </View>
                ) : null}
                <Text
                  style={[
                    styles.bubbleText,
                    { color: m.role === "user" ? "#FFFFFF" : theme.text },
                  ]}
                >
                  {m.content}
                </Text>
              </View>
            ))}

            {chatLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={theme.secondary} />
                <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
                  Analyzing your financial records...
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.inputBar,
              { backgroundColor: theme.surface, borderTopColor: theme.border },
            ]}
          >
            <TextInput
              style={[
                styles.chatInput,
                {
                  backgroundColor: theme.surfaceAlt,
                  color: theme.text,
                },
              ]}
              placeholder="Ask about your spending or budgets..."
              placeholderTextColor={theme.textMuted}
              value={question}
              onChangeText={setQuestion}
              onSubmitEditing={() => handleSendQuestion()}
            />
            <Pressable
              onPress={() => handleSendQuestion()}
              disabled={chatLoading}
              style={[styles.sendBtn, { backgroundColor: theme.secondary }]}
            >
              <Send size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* INSIGHTS & PREDICTION TAB */}
      {activeTab === "insights" ? (
        <ScrollView contentContainerStyle={styles.tabContent}>
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Financial Health Summary
            </Text>
            <Text style={[styles.bigScore, { color: theme.secondary }]}>
              {transactions.length > 0 ? `${summary.healthScore} / 100` : "N/A"}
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
              height={10}
            />
            <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
              {summary.healthExplanation}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.rowHeader}>
              <TrendingUp size={18} color={theme.info} />
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Next-Month Expense Estimate
              </Text>
            </View>
            <Text style={[styles.bigScore, { color: theme.text }]}>
              {summary.predictedNextMonthExpense !== null
                ? formatCurrency(summary.predictedNextMonthExpense, currency)
                : "Insufficient History"}
            </Text>
            <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
              {summary.predictionAssumptions}
            </Text>
          </View>
        </ScrollView>
      ) : null}

      {/* MONTHLY REPORTS TAB */}
      {activeTab === "reports" ? (
        <ScrollView contentContainerStyle={styles.tabContent}>
          <Pressable
            onPress={handleGenerateReport}
            disabled={generatingReport}
            style={[
              styles.genBtn,
              {
                backgroundColor: theme.primary,
                opacity: generatingReport ? 0.7 : 1,
              },
            ]}
          >
            {generatingReport ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <FileText size={18} color="#FFFFFF" />
                <Text style={styles.genBtnText}>
                  Generate {formatMonthLabel(currentMonth)} AI Report
                </Text>
              </>
            )}
          </Pressable>

          {reports.map((r) => (
            <View
              key={r.id}
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.reportHeader}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  {r.title}
                </Text>
                <Pressable onPress={() => shareReport(r)}>
                  <Share2 size={18} color={theme.secondary} />
                </Pressable>
              </View>
              <Text style={[styles.bodyText, { color: theme.text }]}>
                {r.summary}
              </Text>
              <Text style={[styles.subHeading, { color: theme.text }]}>
                Key Observations
              </Text>
              {r.observations.map((obs, idx) => (
                <Text
                  key={idx}
                  style={[styles.bodyText, { color: theme.textSecondary }]}
                >
                  • {obs}
                </Text>
              ))}
              <Text style={[styles.subHeading, { color: theme.text }]}>
                Educational Recommendations
              </Text>
              {r.recommendations.map((rec, idx) => (
                <Text
                  key={idx}
                  style={[styles.bodyText, { color: theme.textSecondary }]}
                >
                  • {rec}
                </Text>
              ))}
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  consentWrap: { paddingHorizontal: 20, marginBottom: 10 },
  consentCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 8,
  },
  consentTitle: { fontSize: 15, fontWeight: "700" },
  consentDesc: { fontSize: 12, textAlign: "center", lineHeight: 18 },
  consentBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  consentBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  tabText: { fontSize: 12, fontWeight: "700" },
  chatContent: { paddingHorizontal: 20, paddingBottom: 16, gap: 10 },
  promptStrip: { gap: 8, paddingVertical: 4 },
  promptChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  promptText: { fontSize: 12, fontWeight: "600" },
  bubble: {
    maxWidth: "86%",
    padding: 13,
    borderRadius: 16,
  },
  userBubble: { alignSelf: "flex-end" },
  aiBubble: { alignSelf: "flex-start", borderWidth: 1 },
  aiHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 4,
  },
  aiLabel: { fontSize: 11, fontWeight: "700" },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  chatInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  tabContent: { paddingHorizontal: 20, paddingBottom: 32, gap: 14 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: "800" },
  bigScore: { fontSize: 26, fontWeight: "800" },
  bodyText: { fontSize: 13, lineHeight: 19 },
  rowHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  genBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
  },
  genBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  reportHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subHeading: { fontSize: 13, fontWeight: "700", marginTop: 4 },
});
