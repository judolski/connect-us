"use client";

/**
 * Error Boundary Component
 * Catches React errors and displays fallback UI
 */

import React from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { logger } from "@/lib/logger";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  static displayName = "ErrorBoundary";

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error("React Error Boundary caught error", error);
    console.error("Error details:", errorInfo);

    this.props.onError?.(error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
            <div className="max-w-md w-full">
              <Alert
                variant="error"
                title="Oops! Something went wrong"
                dismissible={false}
              >
                <div className="space-y-4">
                  <p className="text-sm">
                    We encountered an unexpected error. Please try refreshing the page or contacting support if the problem persists.
                  </p>

                  {process.env.NODE_ENV === "development" && (
                    <details className="text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 p-2 rounded">
                      <summary className="cursor-pointer font-mono">
                        Error details (dev only)
                      </summary>
                      <pre className="mt-2 overflow-auto max-h-40 whitespace-pre-wrap break-words">
                        {this.state.error?.toString()}
                      </pre>
                    </details>
                  )}

                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      onClick={this.handleReset}
                      className="flex-1"
                    >
                      Try Again
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => window.location.href = "/"}
                      className="flex-1"
                    >
                      Go Home
                    </Button>
                  </div>
                </div>
              </Alert>
            </div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
