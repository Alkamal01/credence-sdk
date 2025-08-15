/**
 * Community-First Verification System
 *
 * This module implements the revolutionary community-based identity verification
 * that verifies individuals through existing community trust networks rather
 * than relying on government IDs or formal documentation.
 */
export interface Community {
    id: string;
    name: string;
    type: 'village' | 'neighborhood' | 'market' | 'religious' | 'cooperative' | 'workplace';
    location: {
        state: string;
        lga: string;
        coordinates?: {
            latitude: number;
            longitude: number;
        };
    };
    trustAnchors: TrustAnchor[];
    memberCount: number;
    verificationAccuracy: number;
    createdAt: string;
}
export interface TrustAnchor {
    id: string;
    userId: string;
    role: 'traditional_ruler' | 'religious_leader' | 'cooperative_leader' | 'market_leader' | 'lga_official';
    title: string;
    communityId: string;
    verificationMethod: 'government_id' | 'institutional' | 'cross_verification';
    trustScore: number;
    attestationCount: number;
    accuracyRate: number;
    verifiedAt: string;
}
export interface CommunityMember {
    userId: string;
    communityId: string;
    membershipType: 'resident' | 'worker' | 'trader' | 'farmer' | 'student' | 'visitor';
    residenceDuration: number;
    relationshipStrength: 'strong' | 'moderate' | 'weak';
    attestedBy: string[];
    livelihood?: LivelihoodVerification;
    trustLevel: 'bronze' | 'silver' | 'gold';
    joinedAt: string;
}
export interface LivelihoodVerification {
    type: 'farming' | 'trading' | 'artisan' | 'transport' | 'services' | 'employment';
    description: string;
    location: {
        address?: string;
        coordinates?: {
            latitude: number;
            longitude: number;
        };
        landmarks: string[];
    };
    duration: number;
    seasonalPatterns?: {
        busyMonths: number[];
        slowMonths: number[];
        peakActivity: string;
    };
    economicConnections: {
        suppliers: string[];
        customers: string[];
        colleagues: string[];
        competitors: string[];
    };
    verificationEvidence: {
        satelliteImagery?: boolean;
        marketPresence?: boolean;
        skillDemonstration?: boolean;
        economicActivity?: boolean;
    };
    verifiedAt?: string;
}
export interface CommunityAttestation {
    id: string;
    attesterId: string;
    subjectId: string;
    communityId: string;
    attestationType: 'identity' | 'residence' | 'livelihood' | 'character' | 'family';
    relationship: 'family' | 'neighbor' | 'colleague' | 'friend' | 'business_partner' | 'community_member';
    relationshipDuration: number;
    confidence: 'low' | 'medium' | 'high';
    details: {
        howTheyKnow: string;
        howLongKnown: number;
        frequencyOfInteraction: 'daily' | 'weekly' | 'monthly' | 'occasionally';
        specificKnowledge: string[];
    };
    verificationQuestions?: {
        question: string;
        answer: string;
        verified: boolean;
    }[];
    createdAt: string;
    verifiedAt?: string;
}
export interface ProgressiveTrustLevel {
    level: 'bronze' | 'silver' | 'gold';
    requirements: {
        minimumAttestations: number;
        requiredAttestationTypes: string[];
        minimumCommunityDuration: number;
        livelihoodVerification: boolean;
        institutionalConnections: number;
    };
    benefits: {
        transactionLimits: {
            daily: number;
            monthly: number;
        };
        servicesUnlocked: string[];
        creditEligibility: boolean;
    };
}
export interface CommunityVerificationRequest {
    userId: string;
    communityId: string;
    requestType: 'new_member' | 'trust_upgrade' | 'livelihood_verification';
    requestedLevel: 'bronze' | 'silver' | 'gold';
    supportingData: {
        personalInfo: {
            fullName: string;
            phoneNumber: string;
            dateOfBirth?: string;
            gender?: string;
        };
        residenceInfo: {
            address: string;
            duration: number;
            householdMembers?: string[];
            landmarks: string[];
        };
        livelihoodInfo?: LivelihoodVerification;
        familyConnections?: string[];
        socialConnections?: string[];
    };
    requestedAttestations: {
        attesterId: string;
        relationship: string;
        requestMessage: string;
    }[];
    createdAt: string;
    status: 'pending' | 'in_progress' | 'completed' | 'rejected';
}
export declare class CommunityVerificationService {
    private baseUrl;
    private authHeaders;
    constructor(baseUrl: string, authHeaders: Record<string, string>);
    /**
     * Register a new community with trust anchors
     */
    registerCommunity(community: Omit<Community, 'id' | 'memberCount' | 'verificationAccuracy' | 'createdAt'>): Promise<Community>;
    /**
     * Verify and onboard a trust anchor (community leader)
     */
    verifyTrustAnchor(trustAnchor: Omit<TrustAnchor, 'id' | 'trustScore' | 'attestationCount' | 'accuracyRate' | 'verifiedAt'>): Promise<TrustAnchor>;
    /**
     * Submit a community verification request
     */
    submitVerificationRequest(request: Omit<CommunityVerificationRequest, 'id' | 'createdAt' | 'status'>): Promise<CommunityVerificationRequest>;
    /**
     * Submit an attestation for a community member
     */
    submitAttestation(attestation: Omit<CommunityAttestation, 'id' | 'createdAt' | 'verifiedAt'>): Promise<CommunityAttestation>;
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
     * Get communities near a location
     */
    findNearbyCommunitiesAsync(latitude: number, longitude: number, radius?: number): Promise<Community[]>;
    /**
     * Get user's current trust level and requirements for next level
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
        nextLevelRequirements: ProgressiveTrustLevel;
        estimatedTimeToNextLevel: string;
    }>;
    /**
     * Get attestation requests for a user (people asking them to vouch)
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
}
//# sourceMappingURL=community-verification.d.ts.map