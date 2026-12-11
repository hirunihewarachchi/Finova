import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, Mail, CheckCircle2 } from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { getFriendlyFirebaseError } from "@/utils/format";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { forgotPassword } = useAuth();
  const { theme } = useTheme();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    setErrorMsg(null);
    const trimmed = email.trim();

    if (!trimmed || !/^\S+@\S+\.\S+$/.test(trimmed)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);
      await forgotPassword(trimmed);
      setSent(true);
    } catch (error) {
      setErrorMsg(getFriendlyFirebaseError(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <ArrowLeft size={20} color={theme.text} />
        </Pressable>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.heading, { color: theme.text }]}>
            Reset Password
          </Text>
          <Text style={[styles.subheading, { color: theme.textSecondary }]}>
            Enter your registered email address and we will send you a password
            reset link.
          </Text>

          {errorMsg ? (
            <View
              style={[styles.errorBox, { backgroundColor: theme.expenseBg }]}
            >
              <Text style={[styles.errorText, { color: theme.expense }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {sent ? (
            <View
              style={[styles.successBox, { backgroundColor: theme.incomeBg }]}
            >
              <CheckCircle2 size={20} color={theme.income} />
              <Text style={[styles.successText, { color: theme.income }]}>
                Password reset email sent! Check your inbox and spam folder.
              </Text>
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.inputWrapper,
                  {
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Mail size={18} color={theme.textMuted} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Email Address"
                  placeholderTextColor={theme.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <Pressable
                style={[
                  styles.button,
                  { backgroundColor: theme.primary, opacity: loading ? 0.7 : 1 },
                ]}
                onPress={handleReset}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>Send Reset Link</Text>
                )}
              </Pressable>
            </>
          )}

          <Pressable
            onPress={() => router.replace("/(auth)/login")}
            style={styles.backToLogin}
          >
            <Text style={[styles.backToLoginText, { color: theme.secondary }]}>
              Return to Sign In
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  card: {
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
  },
  heading: {
    fontSize: 22,
    fontWeight: "700",
  },
  subheading: {
    fontSize: 13,
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 19,
  },
  errorBox: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "500",
  },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 16,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  button: {
    height: 52,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  backToLogin: {
    marginTop: 18,
    alignItems: "center",
  },
  backToLoginText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
