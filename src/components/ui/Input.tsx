/**
 * Input component with label and error state
 */

import React from "react";
import clsx from "clsx";
import { AlertCircle } from "lucide-react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      fullWidth = true,
      icon,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <div className={fullWidth ? "w-full" : ""}>
        {label && (
          <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-2">
            {label}
            {props.required && <span className="text-rose-600 ml-1">*</span>}
          </label>
        )}

        <div className="relative">
          {icon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">
              {icon}
            </div>
          )}

          <input
            ref={ref}
            disabled={disabled}
            className={clsx(
              "w-full px-4 py-2 border-2 rounded-lg transition-colors",
              "bg-white dark:bg-slate-800",
              "text-slate-900 dark:text-white",
              "placeholder-slate-500 dark:placeholder-slate-400",
              {
                "border-slate-300 dark:border-slate-600 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20":
                  !error,
                "border-rose-600 dark:border-rose-500 focus:border-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/20":
                  error,
              },
              "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-800",
              icon && "pl-10",
              className
            )}
            {...props}
          />
        </div>

        {error && (
          <div className="flex items-center gap-1 mt-2 text-sm text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        {hint && !error && (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{hint}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
