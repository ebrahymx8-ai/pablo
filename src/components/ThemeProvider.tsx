"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

export type ThemeId =
  | "cartel-light"
  | "girls-pink-light"
  | "boys-noir-gold-light";

export const DEFAULT_THEME: ThemeId = "cartel-light";
export const THEME_STORAGE_KEY = "pablo_theme_v1";

export interface ThemeMeta {
  id: ThemeId;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    id: "cartel-light",
    labelAr: "كلاسيكي فاتح",
    shortLabelAr: "كلاسيكي",
    descriptionAr: "أوف وايت دافئ مع لمسات عنابي وذهبي وتيل",
    swatches: ["#FAF6F0", "#8B1E24", "#C9A24B"],
  },
  {
    id: "girls-pink-light",
    labelAr: "بنات وردي",
    shortLabelAr: "بنات وردي",
    descriptionAr: "وردي فاتح ناعم مع بطاقات بيضاء ولمسات توتية",
    swatches: ["#FFF5F8", "#BE185D", "#F472B6"],
  },
  {
    id: "boys-noir-gold-light",
    labelAr: "أولاد أسود-أحمر-ذهبي",
    shortLabelAr: "أولاد",
    descriptionAr: "عاجي عالي التباين مع حدود فحمية وأحمر قاني وذهبي",
    swatches: ["#111317", "#B91C1C", "#C9A24B"],
  },
];

export function isValidTheme(value: string | null | undefined): value is ThemeId {
  return (
    value === "cartel-light" ||
    value === "girls-pink-light" ||
    value === "boys-noir-gold-light"
  );
}

const listeners = new Set<() => void>();

function readStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function notifyThemeListeners(): void {
  listeners.forEach((l) => l());
}

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    readStoredTheme,
    () => DEFAULT_THEME
  );

  // Sync data-theme attribute on <html> without page reload
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    if (!isValidTheme(next)) return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota or private mode failures
    }
    document.documentElement.setAttribute("data-theme", next);
    notifyThemeListeners();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
