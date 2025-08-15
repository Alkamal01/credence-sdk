/**
 * Geospatial and Satellite Verification Service
 * 
 * This module provides satellite imagery analysis and geospatial verification
 * for livelihood verification, land use analysis, and community mapping.
 */

import { CredenceError } from './errors';

export interface SatelliteImageryAnalysis {
  location: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
  analysisDate: string;
  imageDate: string;
  resolution: number; // meters per pixel
  landUseClassification: {
    agricultural: number; // percentage
    residential: number;
    commercial: number;
    industrial: number;
    forest: number;
    water: number;
    barren: number;
  };
  agriculturalActivity: {
    cropType: string[];
    farmingIntensity: 'low' | 'medium' | 'high';
    seasonalPatterns: {
      plantingSeason: boolean;
      growingSeason: boolean;
      harvestSeason: boolean;
    };
    fieldBoundaries: {
      area: number; // hectares
      perimeter: number; // meters
      shape: 'regular' | 'irregular';
    };
  };
  settlementAnalysis: {
    buildingDensity: 'sparse' | 'medium' | 'dense';
    buildingTypes: string[];
    infrastructurePresence: {
      roads: boolean;
      electricity: boolean;
      water: boolean;
    };
    settlementAge: 'new' | 'established' | 'old';
  };
  changeDetection: {
    significantChanges: boolean;
    changeType: string[];
    changeConfidence: number;
  };
}

export interface GeospatialVerificationRequest {
  userId: string;
  verificationType: 'farming' | 'residence' | 'business' | 'market' | 'community';
  location: {
    latitude: number;
    longitude: number;
    radius: number; // meters
  };
  claimedActivity: {
    type: string;
    duration: number; // months
    seasonality: boolean;
    description: string;
  };
  historicalAnalysis: boolean;
  timeRange: {
    startDate: string;
    endDate: string;
  };
}

export interface LocationConsistencyAnalysis {
  userId: string;
  analysisType: 'residence' | 'work' | 'business';
  timePattern: {
    dailyPattern: {
      hour: number;
      probability: number;
    }[];
    weeklyPattern: {
      day: string;
      probability: number;
    }[];
    monthlyPattern: {
      month: number;
      probability: number;
    }[];
  };
  locationClusters: {
    center: {
      latitude: number;
      longitude: number;
    };
    radius: number;
    frequency: number;
    timeSpent: number; // hours per day
    activityType: string;
  }[];
  consistencyScore: number; // 0-100
  anomalies: {
    date: string;
    location: {
      latitude: number;
      longitude: number;
    };
    anomalyType: string;
    severity: 'low' | 'medium' | 'high';
  }[];
}

export interface MarketActivityAnalysis {
  marketLocation: {
    latitude: number;
    longitude: number;
    name: string;
  };
  operatingDays: string[];
  operatingHours: {
    start: string;
    end: string;
  };
  traderPresence: {
    userId: string;
    stallLocation: {
      latitude: number;
      longitude: number;
    };
    presenceFrequency: number; // 0-1
    averageStayDuration: number; // hours
    consistencyScore: number;
  }[];
  marketDynamics: {
    peakHours: string[];
    seasonalVariations: {
      month: number;
      activityLevel: number;
    }[];
    specialEvents: {
      date: string;
      eventType: string;
      activityIncrease: number;
    }[];
  };
}

export class GeospatialVerificationService {
  private baseUrl: string;
  private authHeaders: Record<string, string>;

  constructor(baseUrl: string, authHeaders: Record<string, string>) {
    this.baseUrl = baseUrl;
    this.authHeaders = authHeaders;
  }

  /**
   * Analyze satellite imagery for livelihood verification
   */
  async analyzeSatelliteImagery(request: GeospatialVerificationRequest): Promise<SatelliteImageryAnalysis> {
    const response = await fetch(`${this.baseUrl}/geospatial/satellite-analysis`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      throw new CredenceError('Failed to analyze satellite imagery', 'SATELLITE_ANALYSIS_FAILED');
    }

    return response.json();
  }

  /**
   * Verify farming activity through satellite imagery
   */
  async verifyFarmingActivity(
    userId: string,
    farmLocation: { latitude: number; longitude: number },
    claimedCropType: string,
    farmingDuration: number
  ): Promise<{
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
  }> {
    const response = await fetch(`${this.baseUrl}/geospatial/farming-verification`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userId,
        farmLocation,
        claimedCropType,
        farmingDuration
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to verify farming activity', 'FARMING_VERIFICATION_FAILED');
    }

    return response.json();
  }

  /**
   * Analyze location consistency for residence verification
   */
  async analyzeLocationConsistency(
    userId: string,
    claimedResidence: { latitude: number; longitude: number },
    analysisMonths: number = 6
  ): Promise<LocationConsistencyAnalysis> {
    const response = await fetch(`${this.baseUrl}/geospatial/location-consistency`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userId,
        claimedResidence,
        analysisMonths
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to analyze location consistency', 'LOCATION_ANALYSIS_FAILED');
    }

    return response.json();
  }

  /**
   * Verify market trader activity
   */
  async verifyMarketTraderActivity(
    userId: string,
    marketLocation: { latitude: number; longitude: number; name: string },
    claimedTradingDays: string[],
    tradingDuration: number
  ): Promise<{
    verified: boolean;
    confidence: number;
    evidence: {
      presenceConsistency: number;
      tradingDaysMatch: boolean;
      marketKnowledge: boolean;
      peerConfirmation: boolean;
    };
    marketAnalysis: MarketActivityAnalysis;
    recommendations: string[];
  }> {
    const response = await fetch(`${this.baseUrl}/geospatial/market-trader-verification`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userId,
        marketLocation,
        claimedTradingDays,
        tradingDuration
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to verify market trader activity', 'MARKET_TRADER_VERIFICATION_FAILED');
    }

    return response.json();
  }

  /**
   * Detect settlement patterns and community boundaries
   */
  async detectSettlementPatterns(
    centerLocation: { latitude: number; longitude: number },
    radius: number = 5000
  ): Promise<{
    settlements: {
      id: string;
      center: { latitude: number; longitude: number };
      boundary: { latitude: number; longitude: number }[];
      population: number;
      settlementType: 'village' | 'town' | 'city' | 'hamlet';
      infrastructure: {
        roads: boolean;
        electricity: boolean;
        water: boolean;
        schools: boolean;
        healthCenters: boolean;
        markets: boolean;
      };
    }[];
    communityBoundaries: {
      name: string;
      boundary: { latitude: number; longitude: number }[];
      landUse: string;
      population: number;
    }[];
    transportNetworks: {
      roads: { latitude: number; longitude: number }[][];
      paths: { latitude: number; longitude: number }[][];
      waterways: { latitude: number; longitude: number }[][];
    };
  }> {
    const response = await fetch(`${this.baseUrl}/geospatial/settlement-patterns`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        centerLocation,
        radius
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to detect settlement patterns', 'SETTLEMENT_DETECTION_FAILED');
    }

    return response.json();
  }

  /**
   * Verify business location and activity
   */
  async verifyBusinessLocation(
    userId: string,
    businessLocation: { latitude: number; longitude: number },
    businessType: string,
    operatingHours: { start: string; end: string },
    operatingDays: string[]
  ): Promise<{
    verified: boolean;
    confidence: number;
    evidence: {
      locationSuitability: boolean;
      activityPatterns: boolean;
      infrastructureAccess: boolean;
      competitorPresence: boolean;
    };
    businessEnvironmentAnalysis: {
      zoning: string;
      footTraffic: 'low' | 'medium' | 'high';
      accessibility: 'poor' | 'fair' | 'good' | 'excellent';
      competition: {
        count: number;
        types: string[];
        proximity: number;
      };
      infrastructure: {
        roadAccess: boolean;
        powerSupply: boolean;
        waterAccess: boolean;
        internetConnectivity: boolean;
      };
    };
    recommendations: string[];
  }> {
    const response = await fetch(`${this.baseUrl}/geospatial/business-verification`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userId,
        businessLocation,
        businessType,
        operatingHours,
        operatingDays
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to verify business location', 'BUSINESS_VERIFICATION_FAILED');
    }

    return response.json();
  }

  /**
   * Generate location-based verification challenges
   */
  async generateLocationChallenges(
    location: { latitude: number; longitude: number },
    challengeType: 'landmarks' | 'routes' | 'businesses' | 'community'
  ): Promise<{
    challenges: {
      id: string;
      question: string;
      options: string[];
      correctAnswer: string;
      difficulty: 'easy' | 'medium' | 'hard';
      localKnowledgeRequired: boolean;
    }[];
    validityPeriod: number; // hours
    passingScore: number; // percentage
  }> {
    const response = await fetch(`${this.baseUrl}/geospatial/location-challenges`, {
      method: 'POST',
      headers: {
        ...this.authHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        location,
        challengeType
      })
    });

    if (!response.ok) {
      throw new CredenceError('Failed to generate location challenges', 'LOCATION_CHALLENGES_FAILED');
    }

    return response.json();
  }
}
