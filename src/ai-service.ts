import { AIInsightsResponse, FraudSignal, DeviceFingerprint, TrustScoreResponse } from './types';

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

export class AIService {
  private config: Required<GroqConfig>;

  constructor(config: GroqConfig) {
    this.config = {
      apiKey: config.apiKey,
      model: config.model || 'llama3-8b-8192',
      baseUrl: config.baseUrl || 'https://api.groq.com/openai/v1'
    };
  }

  /**
   * Analyze verification data for fraud signals using Groq AI
   */
  async analyzeFraudSignals(_verificationId: string, data: VerificationData): Promise<AIInsightsResponse> {
    const prompt = this.buildFraudAnalysisPrompt(data);
    
    try {
      const response = await this.callGroqAPI(prompt);
      return this.parseFraudAnalysisResponse(response);
    } catch (error) {
      console.error('AI fraud analysis failed:', error);
      // Return fallback analysis
      return this.getFallbackFraudAnalysis(data);
    }
  }

  /**
   * Calculate trust score using AI analysis
   */
  async calculateTrustScore(_verificationId: string, data: VerificationData): Promise<TrustScoreResponse> {
    const prompt = this.buildTrustScorePrompt(data);
    
    try {
      const response = await this.callGroqAPI(prompt);
      return this.parseTrustScoreResponse(response);
    } catch (error) {
      console.error('AI trust score calculation failed:', error);
      // Return fallback score
      return this.getFallbackTrustScore(data);
    }
  }

  /**
   * Analyze behavioral patterns for anomalies
   */
  async analyzeBehavioralPatterns(data: VerificationData): Promise<{
    anomalyScore: number;
    patterns: string[];
    confidence: number;
  }> {
    if (!data.behavioralData) {
      return { anomalyScore: 0, patterns: [], confidence: 0 };
    }

    const prompt = this.buildBehavioralAnalysisPrompt(data.behavioralData);
    
    try {
      const response = await this.callGroqAPI(prompt);
      return this.parseBehavioralAnalysisResponse(response);
    } catch (error) {
      console.error('Behavioral analysis failed:', error);
      return { anomalyScore: 0, patterns: [], confidence: 0 };
    }
  }

  private buildFraudAnalysisPrompt(data: VerificationData): string {
    return `
You are an expert fraud detection AI for identity verification. Analyze the following verification data and identify potential fraud signals.

Verification Data:
${JSON.stringify(data, null, 2)}

Please analyze this data and respond with a JSON object containing:
{
  "riskScore": number (0-100, where 100 is highest risk),
  "fraudSignals": [
    {
      "type": "signal_type",
      "severity": "low|medium|high", 
      "description": "detailed description",
      "evidence": {}
    }
  ],
  "recommendations": ["action1", "action2"],
  "confidence": number (0-1)
}

Focus on detecting:
- Device spoofing or emulation
- Synthetic identity indicators
- Behavioral anomalies
- Inconsistent data patterns
- Known fraud patterns

Respond only with valid JSON.
`;
  }

  private buildTrustScorePrompt(data: VerificationData): string {
    return `
You are an AI trust scoring system for identity verification. Calculate a comprehensive trust score based on the verification data.

Verification Data:
${JSON.stringify(data, null, 2)}

Please analyze this data and respond with a JSON object containing:
{
  "score": number (0-100, where 100 is highest trust),
  "version": "1.0",
  "lastUpdated": "ISO timestamp",
  "factors": [
    {
      "type": "factor_name",
      "weight": number (0-1),
      "score": number (0-100),
      "description": "explanation"
    }
  ]
}

Consider these factors:
- Biometric verification quality and liveness
- Device consistency and legitimacy  
- Address verification confidence
- Bank account verification
- Referee confirmation quality
- Behavioral consistency

Weight factors appropriately and provide detailed explanations. Respond only with valid JSON.
`;
  }

  private buildBehavioralAnalysisPrompt(behavioralData: NonNullable<VerificationData['behavioralData']>): string {
    return `
Analyze the following user behavioral data for anomalies that might indicate fraud or bot activity:

Behavioral Data:
${JSON.stringify(behavioralData, null, 2)}

Respond with JSON:
{
  "anomalyScore": number (0-100),
  "patterns": ["pattern1", "pattern2"],
  "confidence": number (0-1)
}

Look for:
- Unusually fast/slow interactions
- Non-human click patterns
- Suspicious mouse movements
- Bot-like behavior indicators

Respond only with valid JSON.
`;
  }

  private async callGroqAPI(prompt: string): Promise<string> {
    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: 'system',
            content: 'You are an expert AI system for fraud detection and trust scoring in identity verification. Always respond with valid JSON only.'
          },
          {
            role: 'user', 
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

  private parseFraudAnalysisResponse(response: string): AIInsightsResponse {
    try {
      const parsed = JSON.parse(response);
      return {
        riskScore: parsed.riskScore || 0,
        fraudSignals: parsed.fraudSignals || [],
        recommendations: parsed.recommendations || [],
        confidence: parsed.confidence || 0
      };
    } catch (error) {
      console.error('Failed to parse fraud analysis response:', error);
      throw new Error('Invalid AI response format');
    }
  }

  private parseTrustScoreResponse(response: string): TrustScoreResponse {
    try {
      const parsed = JSON.parse(response);
      return {
        score: parsed.score || 0,
        version: parsed.version || '1.0',
        lastUpdated: parsed.lastUpdated || new Date().toISOString(),
        factors: parsed.factors || []
      };
    } catch (error) {
      console.error('Failed to parse trust score response:', error);
      throw new Error('Invalid AI response format');
    }
  }

  private parseBehavioralAnalysisResponse(response: string): {
    anomalyScore: number;
    patterns: string[];
    confidence: number;
  } {
    try {
      const parsed = JSON.parse(response);
      return {
        anomalyScore: parsed.anomalyScore || 0,
        patterns: parsed.patterns || [],
        confidence: parsed.confidence || 0
      };
    } catch (error) {
      console.error('Failed to parse behavioral analysis response:', error);
      return { anomalyScore: 0, patterns: [], confidence: 0 };
    }
  }

  private getFallbackFraudAnalysis(data: VerificationData): AIInsightsResponse {
    // Simple rule-based fallback when AI is unavailable
    const signals: FraudSignal[] = [];
    let riskScore = 0;

    // Check device fingerprint anomalies
    if (data.deviceFingerprint) {
      if (!data.deviceFingerprint.userAgent || data.deviceFingerprint.userAgent.includes('bot')) {
        signals.push({
          type: 'suspicious_user_agent',
          severity: 'medium',
          description: 'User agent suggests automated browser or bot',
          evidence: { userAgent: data.deviceFingerprint.userAgent }
        });
        riskScore += 30;
      }
    }

    // Check biometric quality
    if (data.biometricData && data.biometricData.qualityScore < 0.5) {
      signals.push({
        type: 'low_biometric_quality',
        severity: 'low',
        description: 'Biometric image quality is below acceptable threshold',
        evidence: { qualityScore: data.biometricData.qualityScore }
      });
      riskScore += 15;
    }

    return {
      riskScore: Math.min(riskScore, 100),
      fraudSignals: signals,
      recommendations: riskScore > 50 ? ['manual_review'] : ['approve'],
      confidence: 0.6
    };
  }

  private getFallbackTrustScore(data: VerificationData): TrustScoreResponse {
    // Simple rule-based fallback scoring
    let score = 50; // Base score
    const factors = [];

    if (data.biometricData?.faceMatch) {
      score += 20;
      factors.push({
        type: 'biometric_match',
        weight: 0.3,
        value: data.biometricData.livenessScore,
        description: 'Biometric verification successful'
      });
    }

    if (data.deviceFingerprint) {
      score += 15;
      factors.push({
        type: 'device_consistency',
        weight: 0.2,
        value: 0.8,
        description: 'Device fingerprint collected'
      });
    }

    if (data.addressData?.verified) {
      score += 15;
      factors.push({
        type: 'address_verification',
        weight: 0.2,
        value: data.addressData.confidence,
        description: 'Address verification completed'
      });
    }

    return {
      score: Math.min(score, 100),
      version: '1.0',
      lastUpdated: new Date().toISOString(),
      factors
    };
  }
}
