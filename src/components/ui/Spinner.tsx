/**
 * Spinner/Loading component
 */

import React from "react";
import clsx from "clsx";

export type SpinnerSize = "sm" | "md" | "lg";
export type SpinnerVariant = "primary" | "secondary" | "white";

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: SpinnerSize;
  variant?: SpinnerVariant;
}

const sizeStyles: Record<SpinnerSize, string> = {
  sm: "w-4 h-4",
  md: "w-8 h-8",
  lg: "w-12 h-12",
};

const variantStyles: Record<SpinnerVariant, string> = {
  primary: "border-indigo-200 border-t-indigo-600 dark:border-indigo-800 dark:border-t-indigo-400",
  secondary: "border-slate-200 border-t-slate-600 dark:border-slate-700 dark:border-t-slate-400",
  white: "border-white/20 border-t-white",
};

export const Spinner = React.forwardRef<HTMLDivElement, SpinnerProps>(
  (
    { size = "md", variant = "primary", className, ...props },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={clsx(
          "border-4 rounded-full animate-spin",
          sizeStyles[size],
          variantStyles[variant],
          className
        )}
        role="status"
        aria-label="Loading"
        {...props}
      />
    );
  }
);

Spinner.displayName = "Spinner";

/**
 * Loading overlay component
 */
export interface LoadingOverlayProps {
  isLoading: boolean;
  message?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  isLoading,
  message,
}) => {
  if (!isLoading) return null;

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-900 rounded-lg p-6 flex flex-col items-center gap-4">
        <Spinner size="lg" />
        {message && (
          <p className="text-slate-600 dark:text-slate-400 font-medium">
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

LoadingOverlay.displayName = "LoadingOverlay";
