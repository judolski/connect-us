/**
 * Badge component for labels and counts
 */

import React from "react";
import clsx from "clsx";

export type BadgeVariant = "primary" | "secondary" | "success" | "warning" | "destructive";
export type BadgeSize = "sm" | "md" | "lg";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  primary: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-100",
  secondary: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100",
  success: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100",
  destructive: "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-100",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "px-2 py-1 text-xs font-medium rounded",
  md: "px-3 py-1.5 text-sm font-medium rounded-md",
  lg: "px-4 py-2 text-base font-medium rounded-lg",
};

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = "primary",
      size = "md",
      dot = false,
      className,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <span
        ref={ref}
        className={clsx(
          "inline-flex items-center gap-2 font-semibold",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {dot && <div className="w-2 h-2 rounded-full bg-current" />}
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";
