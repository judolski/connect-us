/**
 * React hook for theme management with next-themes
 */

import { useTheme as useNextTheme } from "next-themes";
import { useEffect, useState } from "react";
import type { Theme } from "@/lib/themeConfig";

export const useTheme = () => {
  const nextTheme = useNextTheme();
  const [mounted, setMounted] = useState(false);

  // Avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return {
      theme: "light" as Theme,
      setTheme: () => {},
      themes: ["light", "dark", "system"],
      systemTheme: "light",
      isDark: false,
      mounted: false,
    };
  }

  const isDark = nextTheme.theme === "dark" || 
    (nextTheme.theme === "system" && nextTheme.systemTheme === "dark");

  return {
    theme: (nextTheme.theme as Theme) || "light",
    setTheme: (theme: Theme) => {
      nextTheme.setTheme(theme);
    },
    themes: ["light", "dark", "system"] as Theme[],
    systemTheme: (nextTheme.systemTheme as "light" | "dark") || "light",
    isDark,
    mounted,
  };
};
