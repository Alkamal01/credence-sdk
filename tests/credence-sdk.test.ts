import { CredenceSDK } from '../src/credence-sdk';
import { CredenceError, ERROR_CODES } from '../src/errors';

describe('CredenceSDK', () => {
  const mockFetch = fetch as jest.Mock;

  beforeEach(() => {
    mockFetch.mockClear();
  });

  describe('Constructor', () => {
    it('should create SDK instance with API key (server mode)', () => {
      const sdk = new CredenceSDK({ apiKey: 'test-api-key' });
      expect(sdk.getAuthMode()).toBe('server');
      expect(sdk.isSandbox()).toBe(false);
    });

    it('should create SDK instance with client token (client mode)', () => {
      const sdk = new CredenceSDK({ clientToken: 'test-client-token' });
      expect(sdk.getAuthMode()).toBe('client');
    });

    it('should use sandbox URL when sandbox is true', () => {
      const sdk = new CredenceSDK({ apiKey: 'test-key', sandbox: true });
      expect(sdk.isSandbox()).toBe(true);
    });

    it('should throw error when neither apiKey nor clientToken provided', () => {
      expect(() => new CredenceSDK({})).toThrow(CredenceError);
    });

    it('should throw error when both apiKey and clientToken provided', () => {
      expect(() => new CredenceSDK({ 
        apiKey: 'test-key', 
        clientToken: 'test-token' 
      })).toThrow(CredenceError);
    });
  });

  describe('API Methods', () => {
    let sdk: CredenceSDK;

    beforeEach(() => {
      sdk = new CredenceSDK({ apiKey: 'test-api-key' });
    });

    describe('initVerification', () => {
      it('should initialize verification successfully', async () => {
        const mockResponse = {
          id: 'verification-123',
          clientToken: 'client-token-456',
          status: 'pending',
          expiresAt: '2024-01-01T00:00:00Z',
          createdAt: '2023-12-31T00:00:00Z'
        };

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockResponse)
        });

        const result = await sdk.initVerification({
          userId: 'user-123',
          rulesProfile: 'banking'
        });

        expect(result).toEqual(mockResponse);
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('/verification/init'),
          expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({
              'x-api-key': 'test-api-key',
              'Content-Type': 'application/json'
            })
          })
        );
      });

      it('should throw error in client mode', async () => {
        const clientSdk = new CredenceSDK({ clientToken: 'test-token' });
        
        await expect(clientSdk.initVerification({
          userId: 'user-123'
        })).rejects.toThrow('initVerification requires server mode');
      });

      it('should return mock data when mock mode is enabled', async () => {
        const mockSdk = new CredenceSDK({ 
          apiKey: 'test-key', 
          sandbox: true, 
          mock: true 
        });

        const result = await mockSdk.initVerification({
          userId: 'user-123'
        });

        expect(result).toHaveProperty('id');
        expect(result).toHaveProperty('clientToken');
        expect(result.status).toBe('pending');
        expect(mockFetch).not.toHaveBeenCalled();
      });
    });

    describe('uploadBiometric', () => {
      it('should upload biometric data successfully', async () => {
        const mockResponse = { success: true, timestamp: '2023-12-31T00:00:00Z' };
        const mockFile = new Blob(['test'], { type: 'image/jpeg' });

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockResponse)
        });

        const result = await sdk.uploadBiometric(
          'verification-123',
          mockFile as any,
          'selfie'
        );

        expect(result).toEqual(mockResponse);
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('/verification/verification-123/biometric'),
          expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({
              'x-api-key': 'test-api-key'
            })
          })
        );
      });
    });

    describe('getTrustScore', () => {
      it('should get trust score successfully', async () => {
        const mockResponse = {
          score: 85,
          factors: [
            {
              type: 'identity_verification',
              weight: 0.3,
              value: 0.8,
              description: 'Identity documents verified'
            }
          ],
          lastUpdated: '2023-12-31T00:00:00Z',
          version: '1.0'
        };

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockResponse)
        });

        const result = await sdk.getTrustScore('verification-123');

        expect(result).toEqual(mockResponse);
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('/verification/verification-123/trust-score'),
          expect.objectContaining({
            method: 'GET'
          })
        );
      });
    });

    describe('searchVerifications', () => {
      it('should search verifications successfully', async () => {
        const mockResponse = {
          verifications: [
            {
              id: 'verification-123',
              status: 'completed',
              completedSteps: ['biometric'],
              requiredSteps: ['biometric'],
              trustScore: 85,
              createdAt: '2023-12-31T00:00:00Z',
              updatedAt: '2023-12-31T01:00:00Z'
            }
          ],
          total: 1,
          limit: 10,
          offset: 0
        };

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockResponse)
        });

        const result = await sdk.searchVerifications({
          userId: 'user-123',
          status: 'completed'
        });

        expect(result).toEqual(mockResponse);
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('/verification/search?userId=user-123&status=completed'),
          expect.objectContaining({
            method: 'GET'
          })
        );
      });

      it('should throw error in client mode', async () => {
        const clientSdk = new CredenceSDK({ clientToken: 'test-token' });
        
        await expect(clientSdk.searchVerifications({
          userId: 'user-123'
        })).rejects.toThrow('searchVerifications requires server mode');
      });
    });
  });

  describe('Error Handling', () => {
    let sdk: CredenceSDK;

    beforeEach(() => {
      sdk = new CredenceSDK({ apiKey: 'test-api-key' });
    });

    it('should handle HTTP 401 error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: () => Promise.resolve({ message: 'Invalid API key' })
      });

      await expect(sdk.getTrustScore('verification-123')).rejects.toThrow(CredenceError);
    });

    it('should handle HTTP 429 rate limit error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        json: () => Promise.resolve({ message: 'Rate limit exceeded' })
      });

      await expect(sdk.getTrustScore('verification-123')).rejects.toThrow(CredenceError);
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(sdk.getTrustScore('verification-123')).rejects.toThrow(CredenceError);
    });
  });

  describe('Retry Logic', () => {
    let sdk: CredenceSDK;

    beforeEach(() => {
      sdk = new CredenceSDK({ apiKey: 'test-api-key' });
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should retry on 5xx errors', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          json: () => Promise.resolve({ message: 'Server error' })
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ score: 85, factors: [], lastUpdated: '2023-12-31T00:00:00Z', version: '1.0' })
        });

      const promise = sdk.getTrustScore('verification-123');
      
      // Fast-forward timers to trigger retry
      jest.advanceTimersByTime(1000);
      
      const result = await promise;
      expect(result.score).toBe(85);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should not retry on 4xx errors (except 429)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: () => Promise.resolve({ message: 'Verification not found' })
      });

      await expect(sdk.getTrustScore('verification-123')).rejects.toThrow(CredenceError);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Hooks', () => {
    it('should call onRequest hook', async () => {
      const onRequest = jest.fn();
      const sdk = new CredenceSDK({ 
        apiKey: 'test-api-key',
        onRequest
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ score: 85, factors: [], lastUpdated: '2023-12-31T00:00:00Z', version: '1.0' })
      });

      await sdk.getTrustScore('verification-123');

      expect(onRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('/verification/verification-123/trust-score'),
          method: 'GET'
        })
      );
    });

    it('should call onResponse hook', async () => {
      const onResponse = jest.fn();
      const sdk = new CredenceSDK({ 
        apiKey: 'test-api-key',
        onResponse
      });

      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({ score: 85, factors: [], lastUpdated: '2023-12-31T00:00:00Z', version: '1.0' })
      };

      mockFetch.mockResolvedValueOnce(mockResponse);

      await sdk.getTrustScore('verification-123');

      expect(onResponse).toHaveBeenCalledWith(mockResponse);
    });

    it('should call onError hook', async () => {
      const onError = jest.fn();
      const sdk = new CredenceSDK({ 
        apiKey: 'test-api-key',
        onError
      });

      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(sdk.getTrustScore('verification-123')).rejects.toThrow();

      expect(onError).toHaveBeenCalledWith(expect.any(CredenceError));
    });
  });
});
