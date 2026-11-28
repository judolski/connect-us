"use client";

/**
 * Toast notification component with Sonner library
 */

import { toast as sonnerToast, Toaster } from "sonner";
import { AlertCircle, CheckCircle, Info, AlertTriangle, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning" | "loading";

export interface ToastOptions {
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  dismiss?: boolean;
}

/**
 * Toast service for showing notifications
 */
export const toast = {
  success: (message: string, options?: ToastOptions) => {
    return sonnerToast.success(message, {
      duration: options?.duration ?? 3000,
      action: options?.action,
    });
  },

  error: (message: string, options?: ToastOptions) => {
    return sonnerToast.error(message, {
      duration: options?.duration ?? 5000,
      action: options?.action,
    });
  },

  info: (message: string, options?: ToastOptions) => {
    return sonnerToast.info(message, {
      duration: options?.duration ?? 3000,
      action: options?.action,
    });
  },

  warning: (message: string, options?: ToastOptions) => {
    return sonnerToast.warning(message, {
      duration: options?.duration ?? 4000,
      action: options?.action,
    });
  },

  loading: (message: string) => {
    return sonnerToast.loading(message);
  },

  promise: <T,>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string;
      error: string;
    },
    options?: ToastOptions
  ) => {
    return sonnerToast.promise(promise, {
      ...messages,
      duration: options?.duration,
    });
  },

  dismiss: (toastId?: string | number) => {
    sonnerToast.dismiss(toastId);
  },
};

/**
 * Toast container component - add to root layout
 */
export const ToastProvider: React.FC = () => {
  return (
    <Toaster
      position="top-right"
      expand={false}
      richColors
      closeButton
      theme="system"
      toastOptions={{
        classNames: {
          toast:
            "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg rounded-lg",
          description: "text-slate-600 dark:text-slate-400",
          actionButton: "bg-indigo-600 hover:bg-indigo-700 text-white rounded",
          cancelButton: "bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white",
        },
      }}
    />
  );
};

ToastProvider.displayName = "ToastProvider";
