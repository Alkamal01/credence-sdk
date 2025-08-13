import { 
  CredenceError, 
  ErrorFactory, 
  RetryManager, 
  ErrorReporter, 
  safeAsync,
  ERROR_CODES,
  DEFAULT_RETRY_OPTIONS 
} from '../src/errors';

describe('Error Handling', () => {
  describe('CredenceError', () => {
    it('should create error with message and code', () => {
      const error = new CredenceError('Test error', ERROR_CODES.VALIDATION_ERROR);
      
      expect(error.message).toBe('Test error');
      expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(error.name).toBe('CredenceError');
    });

    it('should create error with details and status code', () => {
      const details = [{ field: 'email', message: 'Invalid email format' }];
      const error = new CredenceError(
        'Validation failed', 
        ERROR_CODES.VALIDATION_ERROR, 
        details, 
        400
      );
      
      expect(error.details).toEqual(details);
      expect(error.statusCode).toBe(400);
    });
  });

  describe('ErrorFactory', () => {
    it('should create config error', () => {
      const error = ErrorFactory.createConfigError('Invalid configuration');
      
      expect(error.code).toBe(ERROR_CODES.INVALID_CONFIG);
      expect(error.message).toBe('Invalid configuration');
    });

    it('should create auth error with status code', () => {
      const error = ErrorFactory.createAuthError('Unauthorized', 401);
      
      expect(error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      expect(error.statusCode).toBe(401);
    });

    it('should create network error with original error', () => {
      const originalError = new Error('Connection timeout');
      const error = ErrorFactory.createNetworkError('Network failed', originalError);
      
      expect(error.code).toBe(ERROR_CODES.NETWORK_ERROR);
      expect(error.details).toEqual([{ message: 'Connection timeout' }]);
    });

    it('should create validation error with field', () => {
      const error = ErrorFactory.createValidationError('Invalid email', 'email');
      
      expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(error.details).toEqual([{ field: 'email', message: 'Invalid email' }]);
    });

    it('should create rate limit error with retry after', () => {
      const error = ErrorFactory.createRateLimitError('Rate limited', 60);
      
      expect(error.code).toBe(ERROR_CODES.RATE_LIMITED);
      expect(error.statusCode).toBe(429);
      expect(error.details).toEqual([{ 
        code: 'retry_after', 
        message: 'Retry after 60 seconds' 
      }]);
    });

    it('should create error from HTTP response', () => {
      const mockResponse = {
        status: 404,
        statusText: 'Not Found'
      } as Response;

      const error = ErrorFactory.fromHttpResponse(mockResponse);
      
      expect(error.code).toBe(ERROR_CODES.VERIFICATION_NOT_FOUND);
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('Not Found');
    });

    it('should create error from HTTP response with error data', () => {
      const mockResponse = {
        status: 400,
        statusText: 'Bad Request'
      } as Response;

      const errorData = {
        message: 'Validation failed',
        code: ERROR_CODES.VALIDATION_ERROR,
        details: [{ field: 'userId', message: 'Required field' }]
      };

      const error = ErrorFactory.fromHttpResponse(mockResponse, errorData);
      
      expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(error.message).toBe('Validation failed');
      expect(error.details).toEqual(errorData.details);
    });
  });

  describe('RetryManager', () => {
    it('should identify retryable errors', () => {
      const retryableError = new CredenceError('Server error', ERROR_CODES.INTERNAL_SERVER_ERROR);
      const nonRetryableError = new CredenceError('Not found', ERROR_CODES.VERIFICATION_NOT_FOUND);
      
      expect(RetryManager.isRetryableError(retryableError, DEFAULT_RETRY_OPTIONS.retryableErrors)).toBe(true);
      expect(RetryManager.isRetryableError(nonRetryableError, DEFAULT_RETRY_OPTIONS.retryableErrors)).toBe(false);
    });

    it('should calculate exponential backoff delay', () => {
      const delay1 = RetryManager.calculateDelay(1, DEFAULT_RETRY_OPTIONS);
      const delay2 = RetryManager.calculateDelay(2, DEFAULT_RETRY_OPTIONS);
      const delay3 = RetryManager.calculateDelay(3, DEFAULT_RETRY_OPTIONS);
      
      expect(delay1).toBe(1000); // Base delay
      expect(delay2).toBe(2000); // 1000 * 2^1
      expect(delay3).toBe(4000); // 1000 * 2^2
    });

    it('should respect max delay', () => {
      const options = { ...DEFAULT_RETRY_OPTIONS, maxDelay: 3000 };
      const delay = RetryManager.calculateDelay(5, options);
      
      expect(delay).toBe(3000); // Should be capped at maxDelay
    });

    it('should retry operation on retryable errors', async () => {
      let attempts = 0;
      const operation = jest.fn().mockImplementation(() => {
        attempts++;
        if (attempts < 3) {
          throw new CredenceError('Server error', ERROR_CODES.INTERNAL_SERVER_ERROR);
        }
        return 'success';
      });

      const result = await RetryManager.withRetry(operation, {
        maxAttempts: 3,
        baseDelay: 10, // Short delay for testing
        maxDelay: 100,
        backoffFactor: 2,
        retryableErrors: [ERROR_CODES.INTERNAL_SERVER_ERROR]
      });

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should not retry on non-retryable errors', async () => {
      const operation = jest.fn().mockImplementation(() => {
        throw new CredenceError('Not found', ERROR_CODES.VERIFICATION_NOT_FOUND);
      });

      await expect(RetryManager.withRetry(operation, {
        maxAttempts: 3,
        baseDelay: 10,
        maxDelay: 100,
        backoffFactor: 2,
        retryableErrors: [ERROR_CODES.INTERNAL_SERVER_ERROR]
      })).rejects.toThrow(CredenceError);

      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should give up after max attempts', async () => {
      const operation = jest.fn().mockImplementation(() => {
        throw new CredenceError('Server error', ERROR_CODES.INTERNAL_SERVER_ERROR);
      });

      await expect(RetryManager.withRetry(operation, {
        maxAttempts: 2,
        baseDelay: 10,
        maxDelay: 100,
        backoffFactor: 2,
        retryableErrors: [ERROR_CODES.INTERNAL_SERVER_ERROR]
      })).rejects.toThrow(CredenceError);

      expect(operation).toHaveBeenCalledTimes(2);
    });
  });

  describe('ErrorReporter', () => {
    beforeEach(() => {
      ErrorReporter.clearErrorLog();
    });

    it('should log errors', () => {
      const error = new CredenceError('Test error', ERROR_CODES.VALIDATION_ERROR);
      
      ErrorReporter.logError(error);
      
      const log = ErrorReporter.getErrorLog();
      expect(log).toHaveLength(1);
      expect(log[0]).toBe(error);
    });

    it('should maintain error log size limit', () => {
      // Log more than max size
      for (let i = 0; i < 150; i++) {
        const error = new CredenceError(`Error ${i}`, ERROR_CODES.VALIDATION_ERROR);
        ErrorReporter.logError(error);
      }
      
      const log = ErrorReporter.getErrorLog();
      expect(log.length).toBeLessThanOrEqual(100); // Max log size
    });

    it('should provide error statistics', () => {
      const error1 = new CredenceError('Error 1', ERROR_CODES.VALIDATION_ERROR);
      const error2 = new CredenceError('Error 2', ERROR_CODES.VALIDATION_ERROR);
      const error3 = new CredenceError('Error 3', ERROR_CODES.NETWORK_ERROR);
      
      ErrorReporter.logError(error1);
      ErrorReporter.logError(error2);
      ErrorReporter.logError(error3);
      
      const stats = ErrorReporter.getErrorStats();
      
      expect(stats.total).toBe(3);
      expect(stats.byCode[ERROR_CODES.VALIDATION_ERROR]).toBe(2);
      expect(stats.byCode[ERROR_CODES.NETWORK_ERROR]).toBe(1);
    });

    it('should clear error log', () => {
      const error = new CredenceError('Test error', ERROR_CODES.VALIDATION_ERROR);
      ErrorReporter.logError(error);
      
      expect(ErrorReporter.getErrorLog()).toHaveLength(1);
      
      ErrorReporter.clearErrorLog();
      
      expect(ErrorReporter.getErrorLog()).toHaveLength(0);
    });
  });

  describe('safeAsync', () => {
    it('should return result on success', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      const result = await safeAsync(operation);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalled();
    });

    it('should return fallback on error', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Test error'));
      
      const result = await safeAsync(operation, 'fallback');
      
      expect(result).toBe('fallback');
    });

    it('should call error handler on error', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Test error'));
      const onError = jest.fn();
      
      await safeAsync(operation, undefined, onError);
      
      expect(onError).toHaveBeenCalledWith(expect.any(CredenceError));
    });

    it('should convert regular errors to CredenceError', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Regular error'));
      const onError = jest.fn();
      
      await safeAsync(operation, undefined, onError);
      
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Regular error',
          code: ERROR_CODES.UNKNOWN_ERROR
        })
      );
    });

    it('should return undefined when no fallback provided', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Test error'));
      
      const result = await safeAsync(operation);
      
      expect(result).toBeUndefined();
    });
  });
});
