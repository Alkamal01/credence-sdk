import { CredenceError, CredenceErrorDetails } from './types';

// Re-export CredenceError for convenience
export { CredenceError } from './types';

// Error codes
export const ERROR_CODES = {
  // Configuration errors
  INVALID_CONFIG: 'INVALID_CONFIG',
  INVALID_AUTH_MODE: 'INVALID_AUTH_MODE',
  MISSING_API_KEY: 'MISSING_API_KEY',
  MISSING_CLIENT_TOKEN: 'MISSING_CLIENT_TOKEN',

  // Network errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  REQUEST_FAILED: 'REQUEST_FAILED',
  REQUEST_TIMEOUT: 'REQUEST_TIMEOUT',
  CONNECTION_FAILED: 'CONNECTION_FAILED',

  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  INVALID_TOKEN: 'INVALID_TOKEN',

  // Validation errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
  MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',

  // Business logic errors
  VERIFICATION_NOT_FOUND: 'VERIFICATION_NOT_FOUND',
  VERIFICATION_EXPIRED: 'VERIFICATION_EXPIRED',
  VERIFICATION_COMPLETED: 'VERIFICATION_COMPLETED',
  STEP_NOT_ALLOWED: 'STEP_NOT_ALLOWED',
  INSUFFICIENT_TRUST_SCORE: 'INSUFFICIENT_TRUST_SCORE',

  // Rate limiting
  RATE_LIMITED: 'RATE_LIMITED',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',

  // Server errors
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  MAINTENANCE_MODE: 'MAINTENANCE_MODE',

  // Offline/sync errors
  OFFLINE_MODE: 'OFFLINE_MODE',
  SYNC_FAILED: 'SYNC_FAILED',
  QUEUE_FULL: 'QUEUE_FULL',

  // Unknown
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'
} as const;

export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];

// Error factory functions
export class ErrorFactory {
  static createConfigError(message: string, details?: CredenceErrorDetails[]): CredenceError {
    return new CredenceError(message, ERROR_CODES.INVALID_CONFIG, details);
  }

  static createAuthError(message: string, statusCode?: number): CredenceError {
    let code: ErrorCode;
    switch (statusCode) {
      case 401:
        code = ERROR_CODES.UNAUTHORIZED;
        break;
      case 403:
        code = ERROR_CODES.FORBIDDEN;
        break;
      default:
        code = ERROR_CODES.INVALID_AUTH_MODE;
    }
    return new CredenceError(message, code, undefined, statusCode);
  }

  static createNetworkError(message: string, originalError?: Error): CredenceError {
    return new CredenceError(
      message,
      ERROR_CODES.NETWORK_ERROR,
      originalError ? [{ message: originalError.message }] : undefined
    );
  }

  static createValidationError(message: string, field?: string): CredenceError {
    const details: CredenceErrorDetails[] = field ? [{ field, message }] : [];
    return new CredenceError(message, ERROR_CODES.VALIDATION_ERROR, details);
  }

  static createRateLimitError(message: string, retryAfter?: number): CredenceError {
    const details: CredenceErrorDetails[] = retryAfter 
      ? [{ code: 'retry_after', message: `Retry after ${retryAfter} seconds` }]
      : [];
    return new CredenceError(message, ERROR_CODES.RATE_LIMITED, details, 429);
  }

  static fromHttpResponse(response: Response, errorData?: any): CredenceError {
    let code: ErrorCode;
    let message = errorData?.message || response.statusText || 'Request failed';

    switch (response.status) {
      case 400:
        code = ERROR_CODES.VALIDATION_ERROR;
        break;
      case 401:
        code = ERROR_CODES.UNAUTHORIZED;
        break;
      case 403:
        code = ERROR_CODES.FORBIDDEN;
        break;
      case 404:
        code = ERROR_CODES.VERIFICATION_NOT_FOUND;
        break;
      case 409:
        code = ERROR_CODES.VERIFICATION_COMPLETED;
        break;
      case 429:
        code = ERROR_CODES.RATE_LIMITED;
        break;
      case 500:
        code = ERROR_CODES.INTERNAL_SERVER_ERROR;
        break;
      case 502:
      case 503:
        code = ERROR_CODES.SERVICE_UNAVAILABLE;
        break;
      default:
        code = ERROR_CODES.REQUEST_FAILED;
    }

    return new CredenceError(
      message,
      errorData?.code || code,
      errorData?.details,
      response.status
    );
  }
}

// Retry utilities
export interface RetryOptions {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
  retryableErrors: ErrorCode[];
}

export const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  baseDelay: 1000,
  maxDelay: 30000,
  backoffFactor: 2,
  retryableErrors: [
    ERROR_CODES.NETWORK_ERROR,
    ERROR_CODES.REQUEST_TIMEOUT,
    ERROR_CODES.CONNECTION_FAILED,
    ERROR_CODES.RATE_LIMITED,
    ERROR_CODES.INTERNAL_SERVER_ERROR,
    ERROR_CODES.SERVICE_UNAVAILABLE
  ]
};

export class RetryManager {
  static isRetryableError(error: CredenceError, retryableErrors: ErrorCode[]): boolean {
    return retryableErrors.includes(error.code as ErrorCode);
  }

  static calculateDelay(attempt: number, options: RetryOptions): number {
    const delay = options.baseDelay * Math.pow(options.backoffFactor, attempt - 1);
    return Math.min(delay, options.maxDelay);
  }

  static async withRetry<T>(
    operation: () => Promise<T>,
    options: Partial<RetryOptions> = {}
  ): Promise<T> {
    const config = { ...DEFAULT_RETRY_OPTIONS, ...options };
    let lastError: CredenceError;

    for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof CredenceError 
          ? error 
          : new CredenceError(
              error instanceof Error ? error.message : 'Unknown error',
              ERROR_CODES.UNKNOWN_ERROR
            );

        // Don't retry on the last attempt or non-retryable errors
        if (attempt === config.maxAttempts || 
            !this.isRetryableError(lastError, config.retryableErrors)) {
          throw lastError;
        }

        // Wait before retrying
        const delay = this.calculateDelay(attempt, config);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }
}

// Error logging and reporting utilities
export class ErrorReporter {
  private static errorLog: CredenceError[] = [];
  private static maxLogSize = 100;

  static logError(error: CredenceError): void {
    this.errorLog.unshift(error);
    
    // Keep log size manageable
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize);
    }

    // Log to console in development
    if (typeof process !== 'undefined' && process.env?.['NODE_ENV'] === 'development') {
      console.error('Credence SDK Error:', {
        code: error.code,
        message: error.message,
        details: error.details,
        statusCode: error.statusCode,
        stack: error.stack
      });
    }
  }

  static getErrorLog(): readonly CredenceError[] {
    return [...this.errorLog];
  }

  static clearErrorLog(): void {
    this.errorLog = [];
  }

  static getErrorStats(): { total: number; byCode: Record<string, number> } {
    const byCode: Record<string, number> = {};
    
    this.errorLog.forEach(error => {
      byCode[error.code] = (byCode[error.code] || 0) + 1;
    });

    return {
      total: this.errorLog.length,
      byCode
    };
  }
}

// Error boundary for async operations
export async function safeAsync<T>(
  operation: () => Promise<T>,
  fallback?: T,
  onError?: (error: CredenceError) => void
): Promise<T | undefined> {
  try {
    return await operation();
  } catch (error) {
    const credenceError = error instanceof CredenceError 
      ? error 
      : new CredenceError(
          error instanceof Error ? error.message : 'Unknown error',
          ERROR_CODES.UNKNOWN_ERROR
        );

    ErrorReporter.logError(credenceError);
    
    if (onError) {
      onError(credenceError);
    }

    return fallback;
  }
}
