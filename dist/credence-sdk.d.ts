import { CredenceConfig, AuthMode, InitVerificationPayload, InitVerificationResponse, DeviceFingerprint, AddressUploadPayload, MicroTxInitPayload, MicroTxInitResponse, MicroTxStatus, RefereeInvitePayload, TrustScoreResponse, VerificationStatus, SearchVerificationsQuery, SearchVerificationsResponse, AIInsightsResponse, EventType, EventCallback, QueuedAction } from './types';
export declare class CredenceSDK {
    private config;
    private authMode;
    private offlineQueue;
    private eventManager;
    constructor(config: CredenceConfig);
    private validateConfig;
    private getDefaultBaseUrl;
    private determineAuthMode;
    private getAuthHeaders;
    private makeRequest;
    private fetchWithRetry;
    private handleErrorResponse;
    private generateMockData;
    /**
     * Initialize a new verification session (server mode only)
     */
    initVerification(payload: InitVerificationPayload): Promise<InitVerificationResponse>;
    /**
     * Upload biometric data for verification
     */
    uploadBiometric(id: string, file: File | Buffer, type: string, deviceFingerprint?: DeviceFingerprint, signedAttestation?: string): Promise<{
        success: boolean;
        timestamp: string;
    }>;
    /**
     * Upload device fingerprint data
     */
    uploadDeviceFingerprint(id: string, payload: DeviceFingerprint): Promise<{
        success: boolean;
        timestamp: string;
    }>;
    /**
     * Upload address verification document or data
     */
    uploadAddress(id: string, payloadOrFile: AddressUploadPayload): Promise<{
        success: boolean;
        timestamp: string;
    }>;
    /**
     * Initialize micro-transaction verification
     */
    initMicroTx(id: string, payload: MicroTxInitPayload): Promise<MicroTxInitResponse>;
    /**
     * Check micro-transaction status
     */
    checkMicroTx(id: string, txId: string): Promise<MicroTxStatus>;
    /**
     * Invite a referee for verification (server mode only)
     */
    inviteReferee(id: string, payload: RefereeInvitePayload): Promise<{
        success: boolean;
        inviteId: string;
    }>;
    /**
     * Get trust score for a verification
     */
    getTrustScore(id: string): Promise<TrustScoreResponse>;
    /**
     * Sync offline attestations queue
     */
    syncOffline(id: string, attestationsQueue: QueuedAction[]): Promise<{
        success: boolean;
        synced: number;
    }>;
    /**
     * Get verification status
     */
    getVerificationStatus(id: string): Promise<VerificationStatus>;
    /**
     * Search verifications (server mode only)
     */
    searchVerifications(queryParams: SearchVerificationsQuery): Promise<SearchVerificationsResponse>;
    /**
     * Get AI insights for fraud detection (optional feature)
     */
    getAIInsights(id: string): Promise<AIInsightsResponse>;
    /**
     * Subscribe to real-time events
     */
    subscribe(eventType: EventType, callback: EventCallback): void;
    /**
     * Unsubscribe from real-time events
     */
    unsubscribe(eventType: EventType, callback?: EventCallback): void;
    /**
     * Offline capture methods
     */
    captureSelfie(data: Blob | Buffer): Promise<void>;
    captureGPS(latitude: number, longitude: number): Promise<void>;
    captureDocs(file: File | Buffer, type: string): Promise<void>;
    /**
     * Sync offline data
     */
    sync(): Promise<{
        success: boolean;
        synced: number;
    }>;
    /**
     * Get current configuration
     */
    getConfig(): Readonly<CredenceConfig>;
    /**
     * Get current authentication mode
     */
    getAuthMode(): AuthMode;
    /**
     * Check if SDK is in sandbox mode
     */
    isSandbox(): boolean;
    /**
     * Check if SDK is in mock mode
     */
    isMock(): boolean;
}
//# sourceMappingURL=credence-sdk.d.ts.map