import {
  CredenceConfig,
  AuthMode,
  CredenceError,
  RequestConfig,
  InitVerificationPayload,
  InitVerificationResponse,
  DeviceFingerprint,
  AddressUploadPayload,
  MicroTxInitPayload,
  MicroTxInitResponse,
  MicroTxStatus,
  RefereeInvitePayload,
  TrustScoreResponse,
  VerificationStatus,
  SearchVerificationsQuery,
  SearchVerificationsResponse,
  SyncOfflinePayload,
  AIInsightsResponse,
  EventType,
  EventCallback,
  QueuedAction
} from './types';
import { OfflineQueue } from './offline-queue';
import { EventManager } from './events';

export class CredenceSDK {
  private config: Required<CredenceConfig>;
  private authMode: AuthMode;
  private offlineQueue: OfflineQueue;
  private eventManager: EventManager;

  constructor(config: CredenceConfig) {
    this.validateConfig(config);
    
    // Set defaults and determine auth mode
    this.config = {
      apiKey: config.apiKey || '',
      clientToken: config.clientToken || '',
      baseUrl: config.baseUrl || this.getDefaultBaseUrl(config.sandbox),
      sandbox: config.sandbox || false,
      mock: config.mock || false,
      onRequest: config.onRequest || (() => {}),
      onResponse: config.onResponse || (() => {}),
      onError: config.onError || (() => {})
    };

    this.authMode = this.determineAuthMode();
    this.offlineQueue = new OfflineQueue();
    this.eventManager = new EventManager(this.config.baseUrl, this.getAuthHeaders());
  }

  private validateConfig(config: CredenceConfig): void {
    if (!config.apiKey && !config.clientToken) {
      throw new CredenceError(
        'Either apiKey or clientToken must be provided',
        'INVALID_CONFIG'
      );
    }

    if (config.apiKey && config.clientToken) {
      throw new CredenceError(
        'Cannot provide both apiKey and clientToken',
        'INVALID_CONFIG'
      );
    }
  }

  private getDefaultBaseUrl(sandbox?: boolean): string {
    return sandbox 
      ? 'https://sandbox.api.credence.xyz/v1'
      : 'https://api.credence.xyz/v1';
  }

  private determineAuthMode(): AuthMode {
    return this.config.apiKey ? 'server' : 'client';
  }

  private getAuthHeaders(): Record<string, string> {
    if (this.authMode === 'server') {
      return { 'x-api-key': this.config.apiKey };
    } else {
      return { 'Authorization': `Bearer ${this.config.clientToken}` };
    }
  }

  private async makeRequest<T>(
    method: string,
    endpoint: string,
    payload?: unknown,
    isFormData: boolean = false
  ): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      ...this.getAuthHeaders(),
      ...(isFormData ? {} : { 'Content-Type': 'application/json' })
    };

    let body: string | FormData | undefined;
    if (payload) {
      if (isFormData && payload instanceof FormData) {
        body = payload;
      } else if (!isFormData) {
        body = JSON.stringify(payload);
      }
    }

    const requestConfig: RequestConfig = {
      url,
      method,
      headers
    };

    if (typeof body === 'string') {
      requestConfig.body = body;
    }

    // Call onRequest hook
    await this.config.onRequest(requestConfig);

    try {
      const fetchOptions: RequestInit = {
        method,
        headers
      };

      if (body !== undefined) {
        fetchOptions.body = body;
      }

      const response = await this.fetchWithRetry(url, fetchOptions);

      // Call onResponse hook
      await this.config.onResponse(response);

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const data = await response.json() as T;
      return data;
    } catch (error) {
      const credenceError = error instanceof CredenceError 
        ? error 
        : new CredenceError(
            error instanceof Error ? error.message : 'Unknown error',
            'REQUEST_FAILED'
          );
      
      // Call onError hook
      await this.config.onError(credenceError);
      throw credenceError;
    }
  }

  private async fetchWithRetry(
    url: string, 
    options: RequestInit, 
    maxRetries: number = 3
  ): Promise<Response> {
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(url, options);
        
        // Don't retry on client errors (4xx), only server errors (5xx) and rate limits (429)
        if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
          return response;
        }

        if (attempt === maxRetries) {
          return response;
        }

        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        
        if (attempt === maxRetries) {
          throw lastError;
        }

        // Exponential backoff for network errors too
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }

  private async handleErrorResponse(response: Response): Promise<never> {
    let errorData: any;
    try {
      errorData = await response.json();
    } catch {
      errorData = { message: response.statusText };
    }

    throw new CredenceError(
      errorData.message || 'Request failed',
      errorData.code || 'REQUEST_FAILED',
      errorData.details,
      response.status
    );
  }

  // Mock data generation for sandbox mode
  private generateMockData(method: string, payload?: unknown): unknown {
    if (!this.config.mock) return payload;

    switch (method) {
      case 'initVerification':
        return {
          id: 'mock-verification-' + Date.now(),
          clientToken: 'mock-client-token-' + Math.random().toString(36).substr(2, 9),
          status: 'pending',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString()
        };
      case 'getTrustScore':
        return {
          score: Math.floor(Math.random() * 100),
          factors: [
            { type: 'identity_verification', weight: 0.3, value: 0.8, description: 'Identity documents verified' },
            { type: 'biometric_match', weight: 0.25, value: 0.9, description: 'Biometric verification passed' },
            { type: 'device_trust', weight: 0.2, value: 0.7, description: 'Device appears trustworthy' }
          ],
          lastUpdated: new Date().toISOString(),
          version: '1.0'
        };
      default:
        return { success: true, timestamp: new Date().toISOString() };
    }
  }

  // Public API methods

  /**
   * Initialize a new verification session (server mode only)
   */
  async initVerification(payload: InitVerificationPayload): Promise<InitVerificationResponse> {
    if (this.authMode !== 'server') {
      throw new CredenceError(
        'initVerification requires server mode (apiKey)',
        'INVALID_AUTH_MODE'
      );
    }

    if (this.config.mock) {
      return this.generateMockData('initVerification') as InitVerificationResponse;
    }

    return this.makeRequest<InitVerificationResponse>('POST', '/verification/init', payload);
  }

  /**
   * Upload biometric data for verification
   */
  async uploadBiometric(
    id: string,
    file: File | Buffer,
    type: string,
    deviceFingerprint?: DeviceFingerprint,
    signedAttestation?: string
  ): Promise<{ success: boolean; timestamp: string }> {
    const formData = new FormData();
    formData.append('file', file as any);
    formData.append('type', type);

    if (deviceFingerprint) {
      formData.append('deviceFingerprint', JSON.stringify(deviceFingerprint));
    }

    if (signedAttestation) {
      formData.append('signedAttestation', signedAttestation);
    }

    if (this.config.mock) {
      return this.generateMockData('uploadBiometric') as { success: boolean; timestamp: string };
    }

    return this.makeRequest<{ success: boolean; timestamp: string }>(
      'POST',
      `/verification/${id}/biometric`,
      formData,
      true
    );
  }

  /**
   * Upload device fingerprint data
   */
  async uploadDeviceFingerprint(
    id: string,
    payload: DeviceFingerprint
  ): Promise<{ success: boolean; timestamp: string }> {
    if (this.config.mock) {
      return this.generateMockData('uploadDeviceFingerprint') as { success: boolean; timestamp: string };
    }

    return this.makeRequest<{ success: boolean; timestamp: string }>(
      'POST',
      `/verification/${id}/device`,
      payload
    );
  }

  /**
   * Upload address verification document or data
   */
  async uploadAddress(
    id: string,
    payloadOrFile: AddressUploadPayload
  ): Promise<{ success: boolean; timestamp: string }> {
    if (payloadOrFile.file) {
      const formData = new FormData();
      formData.append('file', payloadOrFile.file as any);
      formData.append('type', payloadOrFile.type);

      if (payloadOrFile.extractedData) {
        formData.append('extractedData', JSON.stringify(payloadOrFile.extractedData));
      }

      return this.makeRequest<{ success: boolean; timestamp: string }>(
        'POST',
        `/verification/${id}/address`,
        formData,
        true
      );
    } else {
      return this.makeRequest<{ success: boolean; timestamp: string }>(
        'POST',
        `/verification/${id}/address`,
        payloadOrFile
      );
    }
  }

  /**
   * Initialize micro-transaction verification
   */
  async initMicroTx(id: string, payload: MicroTxInitPayload): Promise<MicroTxInitResponse> {
    if (this.config.mock) {
      return {
        txId: 'mock-tx-' + Date.now(),
        toAddress: '0x742d35Cc6634C0532925a3b8D4C9db96DfbBfC88',
        amount: payload.amount || '1000000000000000', // 0.001 ETH in wei
        blockchain: payload.blockchain,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() // 30 minutes
      };
    }

    return this.makeRequest<MicroTxInitResponse>('POST', `/verification/${id}/microtx/init`, payload);
  }

  /**
   * Check micro-transaction status
   */
  async checkMicroTx(id: string, txId: string): Promise<MicroTxStatus> {
    if (this.config.mock) {
      return {
        txId,
        status: 'confirmed',
        transactionHash: '0x' + Math.random().toString(16).substr(2, 64),
        confirmations: 12,
        verifiedAt: new Date().toISOString()
      };
    }

    return this.makeRequest<MicroTxStatus>('GET', `/verification/${id}/microtx/${txId}`);
  }

  /**
   * Invite a referee for verification (server mode only)
   */
  async inviteReferee(id: string, payload: RefereeInvitePayload): Promise<{ success: boolean; inviteId: string }> {
    if (this.authMode !== 'server') {
      throw new CredenceError(
        'inviteReferee requires server mode (apiKey)',
        'INVALID_AUTH_MODE'
      );
    }

    if (this.config.mock) {
      return {
        success: true,
        inviteId: 'invite-' + Date.now()
      };
    }

    return this.makeRequest<{ success: boolean; inviteId: string }>(
      'POST',
      `/verification/${id}/referee`,
      payload
    );
  }

  /**
   * Get trust score for a verification
   */
  async getTrustScore(id: string): Promise<TrustScoreResponse> {
    if (this.config.mock) {
      return this.generateMockData('getTrustScore') as TrustScoreResponse;
    }

    return this.makeRequest<TrustScoreResponse>('GET', `/verification/${id}/trust-score`);
  }

  /**
   * Sync offline attestations queue
   */
  async syncOffline(id: string, attestationsQueue: QueuedAction[]): Promise<{ success: boolean; synced: number }> {
    const payload: SyncOfflinePayload = { attestationsQueue };

    if (this.config.mock) {
      return {
        success: true,
        synced: attestationsQueue.length
      };
    }

    return this.makeRequest<{ success: boolean; synced: number }>(
      'POST',
      `/verification/${id}/sync`,
      payload
    );
  }

  /**
   * Get verification status
   */
  async getVerificationStatus(id: string): Promise<VerificationStatus> {
    if (this.config.mock) {
      return {
        id,
        status: 'in_progress',
        completedSteps: ['device_fingerprint', 'biometric'],
        requiredSteps: ['address_verification', 'micro_transaction'],
        trustScore: 75,
        createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000).toISOString()
      };
    }

    return this.makeRequest<VerificationStatus>('GET', `/verification/${id}`);
  }

  /**
   * Search verifications (server mode only)
   */
  async searchVerifications(queryParams: SearchVerificationsQuery): Promise<SearchVerificationsResponse> {
    if (this.authMode !== 'server') {
      throw new CredenceError(
        'searchVerifications requires server mode (apiKey)',
        'INVALID_AUTH_MODE'
      );
    }

    const searchParams = new URLSearchParams();
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });

    if (this.config.mock) {
      return {
        verifications: [
          {
            id: 'mock-verification-1',
            status: 'completed',
            completedSteps: ['device_fingerprint', 'biometric', 'address_verification'],
            requiredSteps: ['device_fingerprint', 'biometric', 'address_verification'],
            trustScore: 85,
            createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
            updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString()
          }
        ],
        total: 1,
        limit: queryParams.limit || 10,
        offset: queryParams.offset || 0
      };
    }

    const queryString = searchParams.toString();
    const endpoint = queryString ? `/verification/search?${queryString}` : '/verification/search';

    return this.makeRequest<SearchVerificationsResponse>('GET', endpoint);
  }

  /**
   * Get AI insights for fraud detection (optional feature)
   */
  async getAIInsights(id: string): Promise<AIInsightsResponse> {
    if (this.config.mock) {
      return {
        riskScore: Math.floor(Math.random() * 100),
        fraudSignals: [
          {
            type: 'device_anomaly',
            severity: 'low',
            description: 'Device fingerprint shows minor inconsistencies',
            evidence: { confidence: 0.3 }
          }
        ],
        recommendations: ['Request additional verification documents'],
        confidence: 0.85
      };
    }

    return this.makeRequest<AIInsightsResponse>('GET', `/verification/${id}/insights`);
  }

  /**
   * Subscribe to real-time events
   */
  subscribe(eventType: EventType, callback: EventCallback): void {
    this.eventManager.subscribe(eventType, callback);
  }

  /**
   * Unsubscribe from real-time events
   */
  unsubscribe(eventType: EventType, callback?: EventCallback): void {
    this.eventManager.unsubscribe(eventType, callback);
  }

  /**
   * Offline capture methods
   */
  async captureSelfie(data: Blob | Buffer): Promise<void> {
    await this.offlineQueue.addAction('captureSelfie', '/offline/selfie', { data, timestamp: Date.now() });
  }

  async captureGPS(latitude: number, longitude: number): Promise<void> {
    await this.offlineQueue.addAction('captureGPS', '/offline/gps', {
      latitude,
      longitude,
      timestamp: Date.now()
    });
  }

  async captureDocs(file: File | Buffer, type: string): Promise<void> {
    await this.offlineQueue.addAction('captureDocs', '/offline/docs', {
      file,
      type,
      timestamp: Date.now()
    });
  }

  /**
   * Sync offline data
   */
  async sync(): Promise<{ success: boolean; synced: number }> {
    const queuedActions = await this.offlineQueue.getQueuedActions();

    if (queuedActions.length === 0) {
      return { success: true, synced: 0 };
    }

    // For now, we'll sync to a generic endpoint
    // In a real implementation, this would be more sophisticated
    try {
      const result = await this.makeRequest<{ success: boolean; synced: number }>(
        'POST',
        '/sync',
        { actions: queuedActions }
      );

      if (result.success) {
        await this.offlineQueue.clearQueue();
      }

      return result;
    } catch (error) {
      // If sync fails, keep the queue intact
      throw error;
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): Readonly<CredenceConfig> {
    return { ...this.config };
  }

  /**
   * Get current authentication mode
   */
  getAuthMode(): AuthMode {
    return this.authMode;
  }

  /**
   * Check if SDK is in sandbox mode
   */
  isSandbox(): boolean {
    return this.config.sandbox;
  }

  /**
   * Check if SDK is in mock mode
   */
  isMock(): boolean {
    return this.config.mock;
  }
}
