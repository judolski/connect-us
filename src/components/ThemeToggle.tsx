"use client";

/**
 * Theme Toggle Component
 * Button to switch between light, dark, and system themes
 */

import React from "react";
import { useTheme } from "@/hooks/useTheme";
import { Moon, Sun, Settings } from "lucide-react";
import clsx from "clsx";
import type { Theme } from "@/lib/themeConfig";

interface ThemeToggleProps {
  size?: "sm" | "md" | "lg";
  variant?: "icon" | "dropdown";
  showLabel?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  size = "md",
  variant = "icon",
  showLabel = false,
  className,
}) => {
  const { theme, setTheme, mounted } = useTheme();
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Handle click outside for dropdown (must be called before any early return)
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  // Avoid hydration mismatch
  if (!mounted) {
    return <div className={clsx("w-10 h-10", className)} />;
  }

  const themes: Theme[] = ["light", "dark", "system"];
  const themeLabels: Record<Theme, string> = {
    light: "Light",
    dark: "Dark",
    system: "System",
  };
  const themeIcons: Record<Theme, React.ReactNode> = {
    light: <Sun className="w-5 h-5" />,
    dark: <Moon className="w-5 h-5" />,
    system: <Settings className="w-5 h-5" />,
  };

  const sizeStyles = {
    sm: "w-8 h-8 p-1",
    md: "w-10 h-10 p-2",
    lg: "w-12 h-12 p-2.5",
  };

  if (variant === "icon") {
    return (
      <button
        onClick={() => {
          const nextTheme = theme === "light" ? "dark" : "light";
          setTheme(nextTheme);
        }}
        className={clsx(
          "relative inline-flex items-center justify-center rounded-lg transition-colors",
          "hover:bg-slate-200 dark:hover:bg-slate-700",
          "focus:outline-none focus:ring-2 focus:ring-indigo-500",
          sizeStyles[size],
          className
        )}
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        title={`Current theme: ${themeLabels[theme]}`}
      >
        <div className="relative w-5 h-5">
          <div
            className={clsx(
              "absolute inset-0 transition-opacity duration-300",
              theme === "light" ? "opacity-100" : "opacity-0"
            )}
          >
            {themeIcons.light}
          </div>
          <div
            className={clsx(
              "absolute inset-0 transition-opacity duration-300",
              theme === "dark" ? "opacity-100" : "opacity-0"
            )}
          >
            {themeIcons.dark}
          </div>
        </div>
      </button>
    );
  }

  // Dropdown variant
  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={clsx(
          "flex items-center justify-center gap-2 px-3 py-2 rounded-lg",
          "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white",
          "hover:bg-slate-200 dark:hover:bg-slate-700",
          "focus:outline-none focus:ring-2 focus:ring-indigo-500",
          "transition-colors",
          className
        )}
      >
        {themeIcons[theme]}
        {showLabel && <span className="text-sm font-medium">{themeLabels[theme]}</span>}
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div
          className={clsx(
            "absolute top-full right-0 mt-2 w-48 rounded-lg shadow-lg",
            "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700",
            "z-50"
          )}
        >
          {themes.map((t) => (
            <button
              key={t}
              onClick={() => {
                setTheme(t);
                setIsOpen(false);
              }}
              className={clsx(
                "w-full px-4 py-3 text-left flex items-center gap-3",
                "text-slate-900 dark:text-white text-sm font-medium",
                "hover:bg-slate-100 dark:hover:bg-slate-800",
                "first:rounded-t-lg last:rounded-b-lg",
                "transition-colors",
                theme === t &&
                  "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400"
              )}
            >
              {themeIcons[t]}
              <span>{themeLabels[t]}</span>
              {theme === t && (
                <span className="ml-auto text-indigo-600 dark:text-indigo-400">✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

ThemeToggle.displayName = "ThemeToggle";
