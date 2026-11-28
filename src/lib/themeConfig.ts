/**
 * Theme configuration for dark mode support
 */

export type Theme = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "connect-us-theme";

export const ThemeConfig = {
  light: {
    name: "Light",
    value: "light" as const,
    icon: "☀️",
  },
  dark: {
    name: "Dark",
    value: "dark" as const,
    icon: "🌙",
  },
  system: {
    name: "System",
    value: "system" as const,
    icon: "⚙️",
  },
} as const;

/**
 * Get system theme preference
 */
export const getSystemTheme = (): "light" | "dark" => {
  if (typeof window === "undefined") {
    return "light";
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

/**
 * Get effective theme (resolves "system" to actual theme)
 */
export const getEffectiveTheme = (theme: Theme): "light" | "dark" => {
  if (theme === "system") {
    return getSystemTheme();
  }
  return theme;
};
