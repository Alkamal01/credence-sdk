/**
 * Geospatial and Satellite Verification Service
 *
 * This module provides satellite imagery analysis and geospatial verification
 * for livelihood verification, land use analysis, and community mapping.
 */
export interface SatelliteImageryAnalysis {
    location: {
        latitude: number;
        longitude: number;
        accuracy: number;
    };
    analysisDate: string;
    imageDate: string;
    resolution: number;
    landUseClassification: {
        agricultural: number;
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
            area: number;
            perimeter: number;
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
        radius: number;
    };
    claimedActivity: {
        type: string;
        duration: number;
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
        timeSpent: number;
        activityType: string;
    }[];
    consistencyScore: number;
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
        presenceFrequency: number;
        averageStayDuration: number;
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
export declare class GeospatialVerificationService {
    private baseUrl;
    private authHeaders;
    constructor(baseUrl: string, authHeaders: Record<string, string>);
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
     * Analyze location consistency for residence verification
     */
    analyzeLocationConsistency(userId: string, claimedResidence: {
        latitude: number;
        longitude: number;
    }, analysisMonths?: number): Promise<LocationConsistencyAnalysis>;
    /**
     * Verify market trader activity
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
        marketAnalysis: MarketActivityAnalysis;
        recommendations: string[];
    }>;
    /**
     * Detect settlement patterns and community boundaries
     */
    detectSettlementPatterns(centerLocation: {
        latitude: number;
        longitude: number;
    }, radius?: number): Promise<{
        settlements: {
            id: string;
            center: {
                latitude: number;
                longitude: number;
            };
            boundary: {
                latitude: number;
                longitude: number;
            }[];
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
            boundary: {
                latitude: number;
                longitude: number;
            }[];
            landUse: string;
            population: number;
        }[];
        transportNetworks: {
            roads: {
                latitude: number;
                longitude: number;
            }[][];
            paths: {
                latitude: number;
                longitude: number;
            }[][];
            waterways: {
                latitude: number;
                longitude: number;
            }[][];
        };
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
}
//# sourceMappingURL=geospatial-verification.d.ts.map