"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { playThemeSelectSound, stopThemeSound } from "@/lib/themeSound";
import type { ThemeId } from "@/types/game";

export type { ThemeId };

export const DEFAULT_THEME: ThemeId = "cartel-light";
export const THEME_STORAGE_KEY = "pablo_theme_v1";
export const SFX_MUTED_STORAGE_KEY = "pablo_sfx_muted_v1";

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
    descriptionAr: "وردي فاتح ناعم بطابع أميرات (إيفل كوين، الوصيفة، سندريلا، رابونزل)",
    swatches: ["#FFF5F8", "#BE185D", "#F472B6"],
  },
  {
    id: "boys-noir-gold-light",
    labelAr: "أولاد أسود-أحمر-ذهبي",
    shortLabelAr: "أولاد",
    descriptionAr: "عاجي عالي التباين مع حدود فحمية وأحمر قاني وذهبي",
    swatches: ["#111317", "#B91C1C", "#C9A24B"],
  },
  {
    id: "village",
    labelAr: "القرية الصحراوية",
    shortLabelAr: "القرية",
    descriptionAr: "رملي دافئ بطابع صحراوي (الذئب، المحرض، العمدة، العشاب)",
    swatches: ["#F6EFE2", "#7A4B2A", "#C98A3C"],
  },
];

export function isValidTheme(value: string | null | undefined): value is ThemeId {
  return (
    value === "cartel-light" ||
    value === "girls-pink-light" ||
    value === "boys-noir-gold-light" ||
    value === "village"
  );
}

const themeListeners = new Set<() => void>();
const sfxListeners = new Set<() => void>();

function readStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function readStoredSfxMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SFX_MUTED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    themeListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function subscribeSfxMuted(listener: () => void): () => void {
  sfxListeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === SFX_MUTED_STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    sfxListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
  setRoomThemeOverride: (roomTheme: ThemeId | null) => void;
  sfxMuted: boolean;
  toggleSfxMuted: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
  setRoomThemeOverride: () => {},
  sfxMuted: false,
  toggleSfxMuted: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const storedTheme = useSyncExternalStore(
    subscribeTheme,
    readStoredTheme,
    () => DEFAULT_THEME
  );

  const sfxMuted = useSyncExternalStore(
    subscribeSfxMuted,
    readStoredSfxMuted,
    () => false
  );

  // When inside a room, Firestore `room.theme` takes strict precedence for every player
  const [roomThemeOverride, setRoomThemeOverrideState] =
    useState<ThemeId | null>(null);

  const effectiveTheme = roomThemeOverride ?? storedTheme;

  // Sync data-theme attribute on <html> without page reload
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", effectiveTheme);
  }, [effectiveTheme]);

  const setTheme = useCallback(
    (next: ThemeId) => {
      if (!isValidTheme(next)) return;
      // Never allow manual theme changes while locked inside a room
      if (roomThemeOverride !== null) return;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota or private mode failures
      }
      document.documentElement.setAttribute("data-theme", next);
      themeListeners.forEach((l) => l());

      // Play dedicated per-theme preview sound on Create Room selection
      playThemeSelectSound(next, readStoredSfxMuted());
    },
    [roomThemeOverride]
  );

  const setRoomThemeOverride = useCallback((roomTheme: ThemeId | null) => {
    setRoomThemeOverrideState(
      roomTheme && isValidTheme(roomTheme) ? roomTheme : null
    );
  }, []);

  const toggleSfxMuted = useCallback(() => {
    const nextMuted = !readStoredSfxMuted();
    try {
      window.localStorage.setItem(SFX_MUTED_STORAGE_KEY, nextMuted ? "1" : "0");
    } catch {
      // Ignore storage failures
    }
    if (nextMuted) {
      stopThemeSound();
    }
    sfxListeners.forEach((l) => l());
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: effectiveTheme,
        setTheme,
        setRoomThemeOverride,
        sfxMuted,
        toggleSfxMuted,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
