/**
 * Centralized error handling utility
 * Standardizes error types and messages across the application
 */

import { logger } from "./logger";

/**
 * Error codes for standardized error handling
 */
export const ErrorCodes = {
  // Authentication errors (1xxx)
  AUTH_MISSING_TOKEN: "AUTH_001",
  AUTH_INVALID_TOKEN: "AUTH_002",
  AUTH_TOKEN_EXPIRED: "AUTH_003",
  AUTH_INVALID_CREDENTIALS: "AUTH_004",
  AUTH_ACCOUNT_LOCKED: "AUTH_005",

  // Validation errors (2xxx)
  VALIDATION_FAILED: "VALIDATION_001",
  INVALID_EMAIL: "VALIDATION_002",
  INVALID_PHONE: "VALIDATION_003",
  INVALID_PASSWORD: "VALIDATION_004",
  FIELD_REQUIRED: "VALIDATION_005",

  // Resource errors (3xxx)
  RESOURCE_NOT_FOUND: "RESOURCE_001",
  RESOURCE_ALREADY_EXISTS: "RESOURCE_002",
  RESOURCE_DELETED: "RESOURCE_003",

  // Network errors (4xxx)
  NETWORK_ERROR: "NETWORK_001",
  REQUEST_TIMEOUT: "NETWORK_002",
  RATE_LIMIT_EXCEEDED: "NETWORK_003",

  // Server errors (5xxx)
  INTERNAL_SERVER_ERROR: "SERVER_001",
  SERVICE_UNAVAILABLE: "SERVER_002",
  DATABASE_ERROR: "SERVER_003",

  // Business logic errors (6xxx)
  USER_BLOCKED: "BUSINESS_001",
  OPERATION_NOT_ALLOWED: "BUSINESS_002",
  INSUFFICIENT_PERMISSIONS: "BUSINESS_003",

  // Unknown
  UNKNOWN_ERROR: "UNKNOWN_001",
} as const;

/**
 * User-friendly error messages
 */
export const ErrorMessages: Record<string, string> = {
  AUTH_001: "Authentication token is missing. Please log in.",
  AUTH_002: "Your session has expired. Please log in again.",
  AUTH_003: "Your session has expired. Please log in again.",
  AUTH_004: "Invalid email or password.",
  AUTH_005: "Your account has been locked. Please contact support.",

  VALIDATION_001: "Please check your input and try again.",
  VALIDATION_002: "Please enter a valid email address.",
  VALIDATION_003: "Please enter a valid phone number.",
  VALIDATION_004: "Password must be at least 8 characters with uppercase, number, and special character.",
  VALIDATION_005: "This field is required.",

  RESOURCE_001: "The requested item was not found.",
  RESOURCE_002: "This item already exists.",
  RESOURCE_003: "This item has been deleted.",

  NETWORK_001: "Network connection error. Please check your internet connection.",
  NETWORK_002: "Request timed out. Please try again.",
  NETWORK_003: "Too many requests. Please wait a moment and try again.",

  SERVER_001: "Server error. Please try again later.",
  SERVER_002: "Service is temporarily unavailable. Please try again later.",
  SERVER_003: "Database error. Please try again later.",

  BUSINESS_001: "This user is blocked.",
  BUSINESS_002: "This operation is not allowed.",
  BUSINESS_003: "You don't have permission to perform this action.",

  UNKNOWN_001: "Something went wrong. Please try again.",
};

/**
 * Custom error class
 */
export class AppError extends Error {
  constructor(
    public code: string,
    public statusCode: number = 500,
    message?: string,
    public originalError?: Error
  ) {
    super(message || ErrorMessages[code] || ErrorMessages.UNKNOWN_001);
    this.name = "AppError";
    Object.setPrototypeOf(this, AppError.prototype);
  }

  getUserMessage(): string {
    return ErrorMessages[this.code] || this.message;
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      userMessage: this.getUserMessage(),
      statusCode: this.statusCode,
    };
  }
}

/**
 * Handle API errors
 */
export const handleApiError = (error: any): AppError => {
  logger.error("API Error", error);

  // Axios error
  if (error.response) {
    const { status, data } = error.response;
    const code = data?.error?.code || ErrorCodes.INTERNAL_SERVER_ERROR;
    return new AppError(code, status, data?.error?.message, error);
  }

  // Network error
  if (error.message === "Network Error") {
    return new AppError(
      ErrorCodes.NETWORK_ERROR,
      0,
      "Network connection error",
      error
    );
  }

  // Timeout error
  if (error.code === "ECONNABORTED") {
    return new AppError(
      ErrorCodes.REQUEST_TIMEOUT,
      408,
      "Request timed out",
      error
    );
  }

  // Default error
  return new AppError(
    ErrorCodes.UNKNOWN_ERROR,
    500,
    error.message,
    error
  );
};

/**
 * Handle validation errors
 */
export const handleValidationError = (
  field: string,
  value: any
): AppError | null => {
  // Email validation
  if (field === "email") {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
      return new AppError(ErrorCodes.INVALID_EMAIL, 400);
    }
  }

  // Phone validation
  if (field === "phoneNumber") {
    const phoneRegex = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
    if (!phoneRegex.test(value)) {
      return new AppError(ErrorCodes.INVALID_PHONE, 400);
    }
  }

  // Password validation
  if (field === "password") {
    if (value.length < 8) {
      return new AppError(ErrorCodes.INVALID_PASSWORD, 400);
    }
    if (!/[A-Z]/.test(value)) {
      return new AppError(
        ErrorCodes.INVALID_PASSWORD,
        400,
        "Password must contain at least one uppercase letter"
      );
    }
    if (!/[0-9]/.test(value)) {
      return new AppError(
        ErrorCodes.INVALID_PASSWORD,
        400,
        "Password must contain at least one number"
      );
    }
    if (!/[!@#$%^&*]/.test(value)) {
      return new AppError(
        ErrorCodes.INVALID_PASSWORD,
        400,
        "Password must contain at least one special character"
      );
    }
  }

  // Required field validation
  if (!value || (typeof value === "string" && value.trim() === "")) {
    return new AppError(
      ErrorCodes.FIELD_REQUIRED,
      400,
      `${field} is required`
    );
  }

  return null;
};

/**
 * Is error retriable?
 */
export const isRetriableError = (error: AppError): boolean => {
  const retriableCodes = [
    ErrorCodes.NETWORK_ERROR,
    ErrorCodes.REQUEST_TIMEOUT,
    ErrorCodes.RATE_LIMIT_EXCEEDED,
    ErrorCodes.SERVICE_UNAVAILABLE,
    ErrorCodes.INTERNAL_SERVER_ERROR,
  ];

  return retriableCodes.includes(error.code as any);
};

/**
 * Is error client error?
 */
export const isClientError = (error: AppError): boolean => {
  return error.statusCode >= 400 && error.statusCode < 500;
};

/**
 * Is error server error?
 */
export const isServerError = (error: AppError): boolean => {
  return error.statusCode >= 500;
};
