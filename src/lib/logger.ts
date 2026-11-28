/**
 * Logger utility for consistent logging across the application
 * Uses Pino-inspired logging levels
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: any;
  error?: Error;
}

class Logger {
  private isDev = process.env.NODE_ENV === "development";

  private formatMessage(entry: LogEntry): string {
    const { timestamp, level, message } = entry;
    return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  }

  private log(level: LogLevel, message: string, data?: any, error?: Error): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
      error,
    };

    const formatted = this.formatMessage(entry);

    // Browser console
    if (typeof window !== "undefined") {
      const consoleMethod =
        (console[level] as (...args: any[]) => void) || console.log;
      if (data || error) {
        consoleMethod(formatted, data || error);
      } else {
        consoleMethod(formatted);
      }
    }

    // Server-side logging (only in development)
    if (this.isDev && typeof window === "undefined") {
      const consoleMethod =
        (console[level] as (...args: any[]) => void) || console.log;
      if (data || error) {
        consoleMethod(formatted, data || error);
      } else {
        consoleMethod(formatted);
      }
    }

    // TODO: Send critical errors to monitoring service (Sentry, LogRocket, etc.)
    if (level === "error" && !this.isDev) {
      // await sendToMonitoring(entry);
    }
  }

  debug(message: string, data?: any): void {
    if (this.isDev) {
      this.log("debug", message, data);
    }
  }

  info(message: string, data?: any): void {
    this.log("info", message, data);
  }

  warn(message: string, data?: any): void {
    this.log("warn", message, data);
  }

  error(message: string, error?: Error | any, data?: any): void {
    this.log("error", message, data, error);
  }
}

export const logger = new Logger();
