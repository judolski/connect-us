"use client";

/**
 * Tabs component for tabbed content
 */

import React, { useState } from "react";
import clsx from "clsx";
import { motion, type MotionProps } from "framer-motion";

const MotionDiv = motion.div as React.FC<
  React.HTMLAttributes<HTMLDivElement> & MotionProps
>;

export interface TabItem {
  id: string;
  label: string;
  content: React.ReactNode;
  icon?: React.ReactNode;
  badge?: number | string;
}

export interface TabsProps {
  items: TabItem[];
  defaultTabId?: string;
  variant?: "default" | "pills" | "underline";
  onChange?: (tabId: string) => void;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  defaultTabId,
  variant = "default",
  onChange,
}) => {
  const [activeTabId, setActiveTabId] = useState(defaultTabId || items[0]?.id);

  const handleTabChange = (tabId: string) => {
    setActiveTabId(tabId);
    onChange?.(tabId);
  };

  const variantStyles = {
    default: "flex gap-1 border-b border-slate-200 dark:border-slate-700 mb-4",
    pills: "flex gap-2 mb-4",
    underline: "flex gap-4 border-b border-slate-200 dark:border-slate-700 mb-4",
  };

  const tabButtonStyles = {
    default:
      "px-4 py-2 font-medium text-sm border-b-2 transition-colors -mb-[2px]",
    pills: "px-4 py-2 font-medium text-sm rounded-lg transition-colors",
    underline: "px-0 py-3 font-medium text-sm border-b-2 transition-colors -mb-[2px]",
  };

  const getTabButtonClass = (isActive: boolean) => {
    const baseClass = tabButtonStyles[variant as keyof typeof tabButtonStyles];

    if (variant === "pills") {
      return clsx(
        baseClass,
        isActive
          ? "bg-indigo-600 text-white dark:bg-indigo-500"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
      );
    }

    return clsx(
      baseClass,
      isActive
        ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
        : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
    );
  };

  return (
    <div>
      {/* Tab buttons */}
      <div className={variantStyles[variant]}>
        {items.map((item) => {
          const isActive = activeTabId === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleTabChange(item.id)}
              className={getTabButtonClass(isActive)}
            >
              <span className="flex items-center gap-2">
                {item.icon}
                {item.label}
                {item.badge && (
                  <span
                    className={clsx(
                      "ml-1 px-2 py-0.5 text-xs font-semibold rounded-full",
                      isActive
                        ? "bg-white/20"
                        : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-100"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {items.map((item) => (
        <MotionDiv
          key={item.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: activeTabId === item.id ? 1 : 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          hidden={activeTabId !== item.id}
        >
          {item.content}
        </MotionDiv>
      ))}
    </div>
  );
};

Tabs.displayName = "Tabs";
