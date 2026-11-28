/**
 * Alert component for messages and notifications
 */

import React from "react";
import clsx from "clsx";
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from "lucide-react";

export type AlertVariant = "info" | "success" | "warning" | "error";

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  icon?: React.ReactNode;
}

const variantConfig: Record<
  AlertVariant,
  {
    bgColor: string;
    borderColor: string;
    textColor: string;
    icon: React.ReactNode;
  }
> = {
  info: {
    bgColor: "bg-blue-50 dark:bg-blue-950",
    borderColor: "border-blue-200 dark:border-blue-800",
    textColor: "text-blue-800 dark:text-blue-200",
    icon: <Info className="w-5 h-5" />,
  },
  success: {
    bgColor: "bg-emerald-50 dark:bg-emerald-950",
    borderColor: "border-emerald-200 dark:border-emerald-800",
    textColor: "text-emerald-800 dark:text-emerald-200",
    icon: <CheckCircle className="w-5 h-5" />,
  },
  warning: {
    bgColor: "bg-amber-50 dark:bg-amber-950",
    borderColor: "border-amber-200 dark:border-amber-800",
    textColor: "text-amber-800 dark:text-amber-200",
    icon: <AlertTriangle className="w-5 h-5" />,
  },
  error: {
    bgColor: "bg-rose-50 dark:bg-rose-950",
    borderColor: "border-rose-200 dark:border-rose-800",
    textColor: "text-rose-800 dark:text-rose-200",
    icon: <AlertCircle className="w-5 h-5" />,
  },
};

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  (
    {
      variant = "info",
      title,
      dismissible = false,
      onDismiss,
      icon,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const [isDismissed, setIsDismissed] = React.useState(false);

    const config = variantConfig[variant];

    if (isDismissed) return null;

    return (
      <div
        ref={ref}
        className={clsx(
          "flex gap-4 p-4 border rounded-lg",
          config.bgColor,
          config.borderColor,
          config.textColor,
          className
        )}
        role="alert"
        {...props}
      >
        {/* Icon */}
        <div className="flex-shrink-0 mt-0.5">{icon || config.icon}</div>

        {/* Content */}
        <div className="flex-1">
          {title && <h3 className="font-semibold mb-1">{title}</h3>}
          <div className="text-sm">{children}</div>
        </div>

        {/* Close button */}
        {dismissible && (
          <button
            onClick={() => {
              setIsDismissed(true);
              onDismiss?.();
            }}
            className="flex-shrink-0 p-1 hover:bg-black/10 dark:hover:bg-white/10 rounded transition-colors"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }
);

Alert.displayName = "Alert";
