"use client";

/**
 * Typing Indicator Component
 * Shows animated "is typing" indicator
 */

import React from "react";
import clsx from "clsx";

interface TypingIndicatorProps {
  userName?: string;
  isVisible?: boolean;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({
  userName = "User",
  isVisible = true,
}) => {
  if (!isVisible) return null;

  return (
    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-sm py-2">
      <span>{userName} is typing</span>
      <div className="flex gap-1">
        <span
          className="w-1.5 h-1.5 bg-current rounded-full animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="w-1.5 h-1.5 bg-current rounded-full animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="w-1.5 h-1.5 bg-current rounded-full animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </div>
    </div>
  );
};

TypingIndicator.displayName = "TypingIndicator";
