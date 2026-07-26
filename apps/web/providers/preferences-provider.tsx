"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ThemeName } from "@/types/domain";

const THEME_STORAGE_KEY = "rentease:theme";
const THEMES = ["aurore", "minuit"] as const;

interface PreferencesContextValue {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function readStoredValue<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = window.localStorage.getItem(key);
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, updateTheme] = useState<ThemeName>("aurore");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      updateTheme(readStoredValue(THEME_STORAGE_KEY, THEMES, "aurore"));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme === "minuit" ? "dark" : "light";
  }, [theme]);

  const setTheme = useCallback((value: ThemeName) => {
    updateTheme(value);
    window.localStorage.setItem(THEME_STORAGE_KEY, value);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
    }),
    [setTheme, theme],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences doit être utilisé dans PreferencesProvider.");
  }
  return context;
}
