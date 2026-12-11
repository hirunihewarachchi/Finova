import {
  createContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DarkTheme, LightTheme, type ThemePalette } from "@/constants/theme";

export type ThemePreference = "light" | "dark" | "system";

interface ThemeContextType {
  theme: ThemePalette;
  preference: ThemePreference;
  isDark: boolean;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
}

const THEME_STORAGE_KEY = "@finova_theme_preference";

export const ThemeContext = createContext<ThemeContextType | undefined>(
  undefined
);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>("light");

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") {
          setPreference(saved);
        }
      })
      .catch(() => {
        // Ignore storage read errors and fall back to default
      });
  }, []);

  const setThemePreference = async (pref: ThemePreference) => {
    setPreference(pref);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // Ignore storage write errors
    }
  };

  const isDark =
    preference === "dark" || (preference === "system" && systemScheme === "dark");

  const theme = useMemo(() => (isDark ? DarkTheme : LightTheme), [isDark]);

  return (
    <ThemeContext.Provider
      value={{ theme, preference, isDark, setThemePreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
