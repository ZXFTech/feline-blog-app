export const THEMES = ["light", "dark", "sugar", "warm"] as const;
export type Theme = (typeof THEMES)[number];

export const DEFAULT_THEME: Theme = "light";
export const THEME_STORAGE_KEY = "donmiss-theme";

const appearances = {
  light: { "data-theme": "light", "data-theme-preset": "default" },
  dark: { "data-theme": "dark", "data-theme-preset": "default" },
  sugar: { "data-theme": "light", "data-theme-preset": "sugar" },
  warm: { "data-theme": "light", "data-theme-preset": "warm" },
} as const satisfies Record<Theme, { "data-theme": "light" | "dark"; "data-theme-preset": string }>;

export function themeAttributes(theme: Theme) {
  return { "data-design-theme": "feline", ...appearances[theme] } as const;
}
