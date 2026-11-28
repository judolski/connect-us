"use client";

/**
 * Theme Provider Component
 * Wraps the application with next-themes for dark mode support
 */

import React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: string;
  storageKey?: string;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  defaultTheme = "system",
  storageKey = "connect-us-theme",
}) => {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={defaultTheme}
      enableSystem
      storageKey={storageKey}
      themes={["light", "dark"]}
      forcedTheme={undefined}
      enableColorScheme={true}
      disableTransitionOnChange={false}
    >
      {children}
    </NextThemesProvider>
  );
};

ThemeProvider.displayName = "ThemeProvider";
