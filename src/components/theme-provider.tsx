"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_THEME,
  THEMES,
  THEME_STORAGE_KEY,
  themeAttributes,
  type Theme,
} from "@/lib/design-theme";

const THEME_TRANSITION_CLASS = "theme-transitioning";
const THEME_TRANSITION_MS = 800;

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(themeAttributes(theme))) {
    root.setAttribute(name, value);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(DEFAULT_THEME);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      const restored = THEMES.find((candidate) => candidate === stored);
      if (restored) {
        applyTheme(restored);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setThemeState(restored);
      }
    } catch {
      // The default theme is already present when the browser blocks storage access.
    }
  }, []);

  useEffect(
    () => () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      document.documentElement.classList.remove(THEME_TRANSITION_CLASS);
    },
    []
  );

  const setTheme = useCallback((next: Theme) => {
    const root = document.documentElement;
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    root.classList.add(THEME_TRANSITION_CLASS);
    setThemeState(next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(next);
    transitionTimerRef.current = window.setTimeout(() => {
      root.classList.remove(THEME_TRANSITION_CLASS);
      transitionTimerRef.current = null;
    }, THEME_TRANSITION_MS);
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
}

/** Inline script that applies the stored theme before hydration to avoid a flash. */
export function ThemeScript() {
  const attributes = Object.fromEntries(THEMES.map((theme) => [theme, themeAttributes(theme)]));
  const code = `(() => {
    try {
      const saved = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
      const attributes = ${JSON.stringify(attributes)};
      if (saved !== null && Object.hasOwn(attributes, saved)) {
        for (const [name, value] of Object.entries(attributes[saved])) {
          document.documentElement.setAttribute(name, value);
        }
      }
    } catch {}
  })();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
