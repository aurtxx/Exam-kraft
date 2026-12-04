import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const MATERIAL_THEMES = ['cobalt', 'teal', 'indigo'] as const;
export type MaterialTheme = (typeof MATERIAL_THEMES)[number];

const THEME_STORAGE_KEY = 'ezexam_material_theme';
const HC_STORAGE_KEY = 'ezexam_high_contrast';

export interface ThemeContextValue {
  theme: MaterialTheme;
  setTheme: (theme: MaterialTheme) => void;
  highContrast: boolean;
  toggleHighContrast: () => void;
}

const DEFAULT_THEME_VALUE: ThemeContextValue = {
  theme: 'cobalt',
  setTheme: () => {},
  highContrast: false,
  toggleHighContrast: () => {},
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): MaterialTheme {
  if (typeof window === 'undefined') return 'cobalt';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && (MATERIAL_THEMES as readonly string[]).includes(raw)) {
      return raw as MaterialTheme;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'cobalt';
}

function readStoredHighContrast(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(HC_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<MaterialTheme>(readStoredTheme);
  const [highContrast, setHighContrast] = useState<boolean>(readStoredHighContrast);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage write errors
      }
    }
  }, [theme]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('hc', highContrast);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(HC_STORAGE_KEY, String(highContrast));
      } catch {
        // Ignore storage write errors
      }
    }
  }, [highContrast]);

  const setTheme = useCallback((nextTheme: MaterialTheme) => {
    setThemeState(nextTheme);
  }, []);

  const toggleHighContrast = useCallback(() => {
    setHighContrast((prev) => !prev);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      highContrast,
      toggleHighContrast,
    }),
    [theme, setTheme, highContrast, toggleHighContrast]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  return ctx ?? DEFAULT_THEME_VALUE;
}

export default ThemeContext;
