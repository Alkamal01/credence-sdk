/**
 * Community-First Verification System
 * 
 * This module implements the revolutionary community-based identity verification
 * that verifies individuals through existing community trust networks rather
 * than relying on government IDs or formal documentation.
 */

import { CredenceError } from './errors';

// Community Types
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
  verificationAccuracy: number; // 0-1 score based on historical accuracy
  createdAt: string;
}

export interface TrustAnchor {
  id: string;
  userId: string;
  role: 'traditional_ruler' | 'religious_leader' | 'cooperative_leader' | 'market_leader' | 'lga_official';
  title: string; // e.g., "Chief", "Pastor", "Imam", "Chairman"
  communityId: string;
  verificationMethod: 'government_id' | 'institutional' | 'cross_verification';
  trustScore: number; // 0-100
  attestationCount: number;
  accuracyRate: number; // Historical accuracy of their attestations
  verifiedAt: string;
}

export interface CommunityMember {
  userId: string;
  communityId: string;
  membershipType: 'resident' | 'worker' | 'trader' | 'farmer' | 'student' | 'visitor';
  residenceDuration: number; // months
  relationshipStrength: 'strong' | 'moderate' | 'weak';
  attestedBy: string[]; // Array of user IDs who have attested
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
  duration: number; // months in this livelihood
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
  attesterId: string; // User ID of person making attestation
  subjectId: string; // User ID of person being attested for
  communityId: string;
  attestationType: 'identity' | 'residence' | 'livelihood' | 'character' | 'family';
  relationship: 'family' | 'neighbor' | 'colleague' | 'friend' | 'business_partner' | 'community_member';
  relationshipDuration: number; // months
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
    minimumCommunityDuration: number; // months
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

export class CommunityVerificationService {
  private baseUrl: string;
  private authHeaders: Record<string, string>;

  constructor(baseUrl: string, authHeaders: Record<string, string>) {
    this.baseUrl = baseUrl;
    this.authHeaders = authHeaders;
  }

  /**
   * Register a new community with trust anchors
   */
  async registerCommunity(community: Omit<Community, 'id' | 'memberCount' | 'verificationAccuracy' | 'createdAt'>): Promise<Community> {
    const response = await fetch(`${this.baseUrl}/community/register`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(community)
    });

    if (!response.ok) {
      throw new CredenceError('Failed to register community', 'COMMUNITY_REGISTRATION_FAILED');
    }

    return response.json();
  }

  /**
   * Verify and onboard a trust anchor (community leader)
   */
  async verifyTrustAnchor(trustAnchor: Omit<TrustAnchor, 'id' | 'trustScore' | 'attestationCount' | 'accuracyRate' | 'verifiedAt'>): Promise<TrustAnchor> {
    const response = await fetch(`${this.baseUrl}/community/trust-anchor`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(trustAnchor)
    });

    if (!response.ok) {
      throw new CredenceError('Failed to verify trust anchor', 'TRUST_ANCHOR_VERIFICATION_FAILED');
    }

    return response.json();
  }

  /**
   * Submit a community verification request
   */
  async submitVerificationRequest(request: Omit<CommunityVerificationRequest, 'id' | 'createdAt' | 'status'>): Promise<CommunityVerificationRequest> {
    const response = await fetch(`${this.baseUrl}/community/verification-request`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...request,
        createdAt: new Date().toISOString(),
        status: 'pending'
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to submit verification request', 'VERIFICATION_REQUEST_FAILED');
    }

    return response.json();
  }

  /**
   * Submit an attestation for a community member
   */
  async submitAttestation(attestation: Omit<CommunityAttestation, 'id' | 'createdAt' | 'verifiedAt'>): Promise<CommunityAttestation> {
    const response = await fetch(`${this.baseUrl}/community/attestation`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...attestation,
        createdAt: new Date().toISOString()
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to submit attestation', 'ATTESTATION_SUBMISSION_FAILED');
    }

    return response.json();
  }

  /**
   * Verify livelihood through satellite imagery and economic activity analysis
   */
  async verifyLivelihood(userId: string, livelihood: LivelihoodVerification): Promise<{
    verified: boolean;
    confidence: number;
    evidence: {
      satelliteVerification?: boolean;
      economicActivityVerification?: boolean;
      seasonalPatternMatch?: boolean;
      communityConfirmation?: boolean;
    };
    recommendations: string[];
  }> {
    const response = await fetch(`${this.baseUrl}/community/livelihood-verification`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ userId, livelihood })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to verify livelihood', 'LIVELIHOOD_VERIFICATION_FAILED');
    }

    return response.json();
  }

  /**
   * Get communities near a location
   */
  async findNearbyCommunitiesAsync(latitude: number, longitude: number, radius: number = 10): Promise<Community[]> {
    const response = await fetch(`${this.baseUrl}/community/nearby?lat=${latitude}&lng=${longitude}&radius=${radius}`, {
      method: 'GET',
      headers: this.authHeaders
    });

    if (!response.ok) {
      throw new CredenceError('Failed to find nearby communities', 'COMMUNITY_SEARCH_FAILED');
    }

    return response.json();
  }

  /**
   * Get user's current trust level and requirements for next level
   */
  async getUserTrustLevel(userId: string): Promise<{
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
  }> {
    const response = await fetch(`${this.baseUrl}/community/trust-level/${userId}`, {
      method: 'GET',
      headers: this.authHeaders
    });

    if (!response.ok) {
      throw new CredenceError('Failed to get trust level', 'TRUST_LEVEL_FETCH_FAILED');
    }

    return response.json();
  }

  /**
   * Get attestation requests for a user (people asking them to vouch)
   */
  async getAttestationRequests(userId: string): Promise<{
    id: string;
    requesterId: string;
    requesterName: string;
    communityName: string;
    relationship: string;
    requestMessage: string;
    requestedAt: string;
    urgency: 'low' | 'medium' | 'high';
  }[]> {
    const response = await fetch(`${this.baseUrl}/community/attestation-requests/${userId}`, {
      method: 'GET',
      headers: this.authHeaders
    });

    if (!response.ok) {
      throw new CredenceError('Failed to get attestation requests', 'ATTESTATION_REQUESTS_FAILED');
    }

    return response.json();
  }

  /**
   * Analyze community trust network for fraud detection
   */
  async analyzeCommunityTrustNetwork(communityId: string): Promise<{
    networkHealth: number; // 0-100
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
  }> {
    const response = await fetch(`${this.baseUrl}/community/trust-network-analysis/${communityId}`, {
      method: 'GET',
      headers: this.authHeaders
    });

    if (!response.ok) {
      throw new CredenceError('Failed to analyze trust network', 'TRUST_NETWORK_ANALYSIS_FAILED');
    }

    return response.json();
  }
}
