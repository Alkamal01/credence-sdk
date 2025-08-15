import { CredenceError, CredenceErrorDetails } from './types';
export { CredenceError } from './types';
export declare const ERROR_CODES: {
    readonly INVALID_CONFIG: "INVALID_CONFIG";
    readonly INVALID_AUTH_MODE: "INVALID_AUTH_MODE";
    readonly MISSING_API_KEY: "MISSING_API_KEY";
    readonly MISSING_CLIENT_TOKEN: "MISSING_CLIENT_TOKEN";
    readonly NETWORK_ERROR: "NETWORK_ERROR";
    readonly REQUEST_FAILED: "REQUEST_FAILED";
    readonly REQUEST_TIMEOUT: "REQUEST_TIMEOUT";
    readonly CONNECTION_FAILED: "CONNECTION_FAILED";
    readonly UNAUTHORIZED: "UNAUTHORIZED";
    readonly FORBIDDEN: "FORBIDDEN";
    readonly TOKEN_EXPIRED: "TOKEN_EXPIRED";
    readonly INVALID_TOKEN: "INVALID_TOKEN";
    readonly VALIDATION_ERROR: "VALIDATION_ERROR";
    readonly INVALID_PAYLOAD: "INVALID_PAYLOAD";
    readonly MISSING_REQUIRED_FIELD: "MISSING_REQUIRED_FIELD";
    readonly INVALID_FILE_TYPE: "INVALID_FILE_TYPE";
    readonly FILE_TOO_LARGE: "FILE_TOO_LARGE";
    readonly VERIFICATION_NOT_FOUND: "VERIFICATION_NOT_FOUND";
    readonly VERIFICATION_EXPIRED: "VERIFICATION_EXPIRED";
    readonly VERIFICATION_COMPLETED: "VERIFICATION_COMPLETED";
    readonly STEP_NOT_ALLOWED: "STEP_NOT_ALLOWED";
    readonly INSUFFICIENT_TRUST_SCORE: "INSUFFICIENT_TRUST_SCORE";
    readonly RATE_LIMITED: "RATE_LIMITED";
    readonly QUOTA_EXCEEDED: "QUOTA_EXCEEDED";
    readonly INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR";
    readonly SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE";
    readonly MAINTENANCE_MODE: "MAINTENANCE_MODE";
    readonly OFFLINE_MODE: "OFFLINE_MODE";
    readonly SYNC_FAILED: "SYNC_FAILED";
    readonly QUEUE_FULL: "QUEUE_FULL";
    readonly UNKNOWN_ERROR: "UNKNOWN_ERROR";
};
export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];
export declare class ErrorFactory {
    static createConfigError(message: string, details?: CredenceErrorDetails[]): CredenceError;
    static createAuthError(message: string, statusCode?: number): CredenceError;
    static createNetworkError(message: string, originalError?: Error): CredenceError;
    static createValidationError(message: string, field?: string): CredenceError;
    static createRateLimitError(message: string, retryAfter?: number): CredenceError;
    static fromHttpResponse(response: Response, errorData?: any): CredenceError;
}
export interface RetryOptions {
    maxAttempts: number;
    baseDelay: number;
    maxDelay: number;
    backoffFactor: number;
    retryableErrors: ErrorCode[];
}
export declare const DEFAULT_RETRY_OPTIONS: RetryOptions;
export declare class RetryManager {
    static isRetryableError(error: CredenceError, retryableErrors: ErrorCode[]): boolean;
    static calculateDelay(attempt: number, options: RetryOptions): number;
    static withRetry<T>(operation: () => Promise<T>, options?: Partial<RetryOptions>): Promise<T>;
}
export declare class ErrorReporter {
    private static errorLog;
    private static maxLogSize;
    static logError(error: CredenceError): void;
    static getErrorLog(): readonly CredenceError[];
    static clearErrorLog(): void;
    static getErrorStats(): {
        total: number;
        byCode: Record<string, number>;
    };
}
export declare function safeAsync<T>(operation: () => Promise<T>, fallback?: T, onError?: (error: CredenceError) => void): Promise<T | undefined>;
//# sourceMappingURL=errors.d.ts.map