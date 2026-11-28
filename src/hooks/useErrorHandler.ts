/**
 * React hook for standardized error handling with toast notifications
 */

import { useCallback } from "react";
import { toast } from "@/components/ui/Toast";
import {
  AppError,
  handleApiError,
  isRetriableError,
} from "@/lib/errorHandler";
import { logger } from "@/lib/logger";

interface UseErrorHandlerOptions {
  showToast?: boolean;
  onError?: (error: AppError) => void;
  onRetry?: () => void;
}

export const useErrorHandler = ({
  showToast = true,
  onError,
  onRetry,
}: UseErrorHandlerOptions = {}) => {
  /**
   * Handle any error and show appropriate UI feedback
   */
  const handleError = useCallback(
    (error: any, context?: string) => {
      const appError = error instanceof AppError ? error : handleApiError(error);

      logger.error(`Error${context ? ` in ${context}` : ""}`, appError);

      // Show toast notification
      if (showToast) {
        const userMessage = appError.getUserMessage();
        const isRetriable = isRetriableError(appError);

        if (isRetriable && onRetry) {
          toast.error(userMessage, {
            action: { label: "Retry", onClick: onRetry },
            duration: 5000,
          });
        } else {
          toast.error(userMessage, { duration: 4000 });
        }
      }

      // Call custom error handler
      onError?.(appError);

      return appError;
    },
    [showToast, onError, onRetry]
  );

  /**
   * Handle validation error
   */
  const handleValidationError = useCallback(
    (field: string, message?: string) => {
      const error = new AppError(
        "VALIDATION_001",
        400,
        message || `Please check the ${field} field`
      );

      if (showToast) {
        toast.error(error.getUserMessage());
      }

      return error;
    },
    [showToast]
  );

  /**
   * Handle async operation with error handling
   */
  const handleAsyncOperation = useCallback(
    async <T,>(
      operation: () => Promise<T>,
      options?: {
        loadingMessage?: string;
        successMessage?: string;
        errorContext?: string;
      }
    ): Promise<T | null> => {
      try {
        if (options?.loadingMessage) {
          toast.loading(options.loadingMessage);
        }

        const result = await operation();

        if (options?.successMessage) {
          toast.success(options.successMessage);
        }

        return result;
      } catch (error) {
        handleError(error, options?.errorContext);
        return null;
      }
    },
    [handleError, showToast]
  );

  return {
    handleError,
    handleValidationError,
    handleAsyncOperation,
  };
};
