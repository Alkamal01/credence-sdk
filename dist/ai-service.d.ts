import { AIInsightsResponse, DeviceFingerprint, TrustScoreResponse } from './types';
export interface GroqConfig {
    apiKey: string;
    model?: string;
    baseUrl?: string;
}
export interface VerificationData {
    biometricData?: {
        faceMatch: boolean;
        livenessScore: number;
        qualityScore: number;
    };
    deviceFingerprint?: DeviceFingerprint;
    addressData?: {
        verified: boolean;
        confidence: number;
        source: string;
    };
    bankData?: {
        accountVerified: boolean;
        transactionHistory: number;
        riskLevel: string;
    };
    refereeData?: {
        confirmed: boolean;
        relationship: string;
        trustLevel: number;
    };
    behavioralData?: {
        sessionDuration: number;
        clickPatterns: number[];
        typingSpeed: number;
        mouseMovements: number;
    };
}
export declare class AIService {
    private config;
    constructor(config: GroqConfig);
    /**
     * Analyze verification data for fraud signals using Groq AI
     */
    analyzeFraudSignals(_verificationId: string, data: VerificationData): Promise<AIInsightsResponse>;
    /**
     * Calculate trust score using AI analysis
     */
    calculateTrustScore(_verificationId: string, data: VerificationData): Promise<TrustScoreResponse>;
    /**
     * Analyze behavioral patterns for anomalies
     */
    analyzeBehavioralPatterns(data: VerificationData): Promise<{
        anomalyScore: number;
        patterns: string[];
        confidence: number;
    }>;
    private buildFraudAnalysisPrompt;
    private buildTrustScorePrompt;
    private buildBehavioralAnalysisPrompt;
    private callGroqAPI;
    private parseFraudAnalysisResponse;
    private parseTrustScoreResponse;
    private parseBehavioralAnalysisResponse;
    private getFallbackFraudAnalysis;
    private getFallbackTrustScore;
}
//# sourceMappingURL=ai-service.d.ts.map