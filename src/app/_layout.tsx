import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/context/AuthContext";
import { LoaderProvider } from "@/context/LoaderContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";

function RootNavigator() {
  const { user, loading } = useAuth();
  const { theme, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!user && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (user && inAuthGroup) {
      router.replace("/(dashboard)/home");
    }
  }, [user, loading, segments, router]);

  if (loading) {
    return (
      <View style={[styles.splash, { backgroundColor: theme.background }]}>
        <Text style={[styles.splashLogo, { color: theme.primary }]}>FINOVA</Text>
        <ActivityIndicator
          size="large"
          color={theme.secondary}
          style={{ marginTop: 16 }}
        />
        <Text style={[styles.splashSub, { color: theme.textSecondary }]}>
          Securing your financial workspace...
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LoaderProvider>
          <RootNavigator />
        </LoaderProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  splashLogo: {
    fontSize: 36,
    fontWeight: "800",
    letterSpacing: 2,
  },
  splashSub: {
    marginTop: 12,
    fontSize: 13,
  },
});
