import { CredenceConfig, AuthMode, InitVerificationPayload, InitVerificationResponse, DeviceFingerprint, AddressUploadPayload, MicroTxInitPayload, MicroTxInitResponse, MicroTxStatus, RefereeInvitePayload, TrustScoreResponse, VerificationStatus, SearchVerificationsQuery, SearchVerificationsResponse, AIInsightsResponse, EventType, EventCallback, QueuedAction } from './types';
import { Community, TrustAnchor, CommunityAttestation, CommunityVerificationRequest, LivelihoodVerification } from './community-verification';
import { GeospatialVerificationRequest, SatelliteImageryAnalysis } from './geospatial-verification';
export declare class CredenceSDK {
    private config;
    private authMode;
    private offlineQueue;
    private eventManager;
    private aiService?;
    private communityService;
    private geospatialService;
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
     * Analyze behavioral patterns for anomaly detection
     */
    analyzeBehavioralPatterns(id: string): Promise<{
        anomalyScore: number;
        patterns: string[];
        confidence: number;
    }>;
    /**
     * Register a new community with trust anchors
     */
    registerCommunity(community: Omit<Community, 'id' | 'memberCount' | 'verificationAccuracy' | 'createdAt'>): Promise<Community>;
    /**
     * Verify and onboard a trust anchor (community leader)
     */
    verifyTrustAnchor(trustAnchor: Omit<TrustAnchor, 'id' | 'trustScore' | 'attestationCount' | 'accuracyRate' | 'verifiedAt'>): Promise<TrustAnchor>;
    /**
     * Submit a community verification request for a user
     */
    submitCommunityVerificationRequest(request: Omit<CommunityVerificationRequest, 'id' | 'createdAt' | 'status'>): Promise<CommunityVerificationRequest>;
    /**
     * Submit an attestation for a community member
     */
    submitCommunityAttestation(attestation: Omit<CommunityAttestation, 'id' | 'createdAt' | 'verifiedAt'>): Promise<CommunityAttestation>;
    /**
     * Verify livelihood through satellite imagery and economic activity analysis
     */
    verifyLivelihood(userId: string, livelihood: LivelihoodVerification): Promise<{
        verified: boolean;
        confidence: number;
        evidence: {
            satelliteVerification?: boolean;
            economicActivityVerification?: boolean;
            seasonalPatternMatch?: boolean;
            communityConfirmation?: boolean;
        };
        recommendations: string[];
    }>;
    /**
     * Find communities near a location
     */
    findNearbyCommunitiesAsync(latitude: number, longitude: number, radius?: number): Promise<Community[]>;
    /**
     * Get user's current trust level and progress
     */
    getUserTrustLevel(userId: string): Promise<{
        currentLevel: 'bronze' | 'silver' | 'gold';
        progress: {
            attestationsReceived: number;
            attestationsRequired: number;
            communityDuration: number;
            livelihoodVerified: boolean;
            institutionalConnections: number;
        };
        nextLevelRequirements: any;
        estimatedTimeToNextLevel: string;
    }>;
    /**
     * Get attestation requests for a user
     */
    getAttestationRequests(userId: string): Promise<{
        id: string;
        requesterId: string;
        requesterName: string;
        communityName: string;
        relationship: string;
        requestMessage: string;
        requestedAt: string;
        urgency: 'low' | 'medium' | 'high';
    }[]>;
    /**
     * Analyze community trust network for fraud detection
     */
    analyzeCommunityTrustNetwork(communityId: string): Promise<{
        networkHealth: number;
        fraudRiskSignals: {
            type: string;
            severity: 'low' | 'medium' | 'high';
            description: string;
            affectedMembers: string[];
        }[];
        recommendations: string[];
        trustFlowAnalysis: {
            centralNodes: string[];
            isolatedNodes: string[];
            suspiciousPatterns: string[];
        };
    }>;
    /**
     * Analyze satellite imagery for livelihood verification
     */
    analyzeSatelliteImagery(request: GeospatialVerificationRequest): Promise<SatelliteImageryAnalysis>;
    /**
     * Verify farming activity through satellite imagery
     */
    verifyFarmingActivity(userId: string, farmLocation: {
        latitude: number;
        longitude: number;
    }, claimedCropType: string, farmingDuration: number): Promise<{
        verified: boolean;
        confidence: number;
        evidence: {
            cropTypeMatch: boolean;
            seasonalPatternMatch: boolean;
            farmSizeConsistent: boolean;
            activityDurationMatch: boolean;
        };
        recommendations: string[];
        satelliteAnalysis: SatelliteImageryAnalysis;
    }>;
    /**
     * Verify market trader activity through location analysis
     */
    verifyMarketTraderActivity(userId: string, marketLocation: {
        latitude: number;
        longitude: number;
        name: string;
    }, claimedTradingDays: string[], tradingDuration: number): Promise<{
        verified: boolean;
        confidence: number;
        evidence: {
            presenceConsistency: number;
            tradingDaysMatch: boolean;
            marketKnowledge: boolean;
            peerConfirmation: boolean;
        };
        marketAnalysis: any;
        recommendations: string[];
    }>;
    /**
     * Verify business location and activity
     */
    verifyBusinessLocation(userId: string, businessLocation: {
        latitude: number;
        longitude: number;
    }, businessType: string, operatingHours: {
        start: string;
        end: string;
    }, operatingDays: string[]): Promise<{
        verified: boolean;
        confidence: number;
        evidence: {
            locationSuitability: boolean;
            activityPatterns: boolean;
            infrastructureAccess: boolean;
            competitorPresence: boolean;
        };
        businessEnvironmentAnalysis: any;
        recommendations: string[];
    }>;
    /**
     * Generate location-based verification challenges
     */
    generateLocationChallenges(location: {
        latitude: number;
        longitude: number;
    }, challengeType: 'landmarks' | 'routes' | 'businesses' | 'community'): Promise<{
        challenges: {
            id: string;
            question: string;
            options: string[];
            correctAnswer: string;
            difficulty: 'easy' | 'medium' | 'hard';
            localKnowledgeRequired: boolean;
        }[];
        validityPeriod: number;
        passingScore: number;
    }>;
    /**
     * Get comprehensive verification data for AI analysis
     */
    private getVerificationData;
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