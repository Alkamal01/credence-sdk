// Node.js Buffer type for environments that support it
type Buffer = {
  readonly length: number;
  toString(encoding?: string): string;
  slice(start?: number, end?: number): Buffer;
};

// Configuration types
export interface CredenceConfig {
  apiKey?: string;
  clientToken?: string;
  baseUrl?: string;
  sandbox?: boolean;
  mock?: boolean;
  onRequest?: (config: RequestConfig) => void | Promise<void>;
  onResponse?: (response: Response) => void | Promise<void>;
  onError?: (error: CredenceError) => void | Promise<void>;
  // AI Configuration
  ai?: {
    groqApiKey?: string;
    model?: string;
    enabled?: boolean;
  };
}

export interface RequestConfig {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

// Authentication modes
export type AuthMode = 'server' | 'client';

// Rules profiles
export type RulesProfile = 'banking' | 'marketplace' | 'micro-lending' | 'community-first';

// Biometric types
export type BiometricType = 'selfie' | 'liveness' | 'voice' | 'fingerprint';

// Error types
export interface CredenceErrorDetails {
  field?: string;
  code?: string;
  message?: string;
}

export class CredenceError extends Error {
  public readonly code: string;
  public readonly details?: CredenceErrorDetails[];
  public readonly statusCode?: number;

  constructor(message: string, code: string, details?: CredenceErrorDetails[], statusCode?: number) {
    super(message);
    this.name = 'CredenceError';
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
    if (statusCode !== undefined) {
      this.statusCode = statusCode;
    }
  }
}

// API Request/Response types
export interface InitVerificationPayload {
  userId: string;
  rulesProfile?: RulesProfile;
  metadata?: Record<string, unknown>;
  callbackUrl?: string;
  expiresAt?: string;
}

export interface InitVerificationResponse {
  id: string;
  clientToken: string;
  status: VerificationStatus;
  expiresAt: string;
  createdAt: string;
}

export interface BiometricUploadPayload {
  file: File | Buffer;
  type: BiometricType;
  deviceFingerprint?: DeviceFingerprint;
  signedAttestation?: string;
}

export interface DeviceFingerprint {
  userAgent: string;
  screenResolution: string;
  timezone: string;
  language: string;
  platform: string;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  colorDepth?: number;
  pixelRatio?: number;
  touchSupport?: boolean;
  webglVendor?: string;
  webglRenderer?: string;
  audioFingerprint?: string;
  canvasFingerprint?: string;
  fontsFingerprint?: string;
}

export interface AddressUploadPayload {
  type: 'utility_bill' | 'bank_statement' | 'lease_agreement' | 'government_document';
  file?: File | Buffer;
  extractedData?: {
    fullName: string;
    address: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    documentDate: string;
  };
}

export interface MicroTxInitPayload {
  walletAddress: string;
  blockchain: 'ethereum' | 'polygon' | 'bsc' | 'arbitrum';
  amount?: string; // In wei or smallest unit
}

export interface MicroTxInitResponse {
  txId: string;
  toAddress: string;
  amount: string;
  blockchain: string;
  expiresAt: string;
}

export interface MicroTxStatus {
  txId: string;
  status: 'pending' | 'confirmed' | 'failed' | 'expired';
  transactionHash?: string;
  confirmations?: number;
  verifiedAt?: string;
}

export interface RefereeInvitePayload {
  email: string;
  name?: string;
  relationship: string;
  message?: string;
}

export interface TrustScoreResponse {
  score: number;
  factors: TrustScoreFactor[];
  lastUpdated: string;
  version: string;
}

export interface TrustScoreFactor {
  type: string;
  weight: number;
  value: number;
  description: string;
}

export interface VerificationStatus {
  id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'expired';
  completedSteps: string[];
  requiredSteps: string[];
  trustScore?: number;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

export interface SearchVerificationsQuery {
  userId?: string;
  status?: string;
  createdAfter?: string;
  createdBefore?: string;
  limit?: number;
  offset?: number;
}

export interface SearchVerificationsResponse {
  verifications: VerificationStatus[];
  total: number;
  limit: number;
  offset: number;
}

// Offline queue types
export interface QueuedAction {
  id: string;
  method: string;
  url: string;
  payload: unknown;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
}

export interface SyncOfflinePayload {
  attestationsQueue: QueuedAction[];
}

// Event types
export type EventType = 'verification.updated' | 'trustscore.updated';

export interface CredenceEvent {
  type: EventType;
  data: unknown;
  timestamp: string;
}

export interface EventCallback {
  (event: CredenceEvent): void;
}

// AI Insights
export interface AIInsightsResponse {
  riskScore: number;
  fraudSignals: FraudSignal[];
  recommendations: string[];
  confidence: number;
}

export interface FraudSignal {
  type: string;
  severity: 'low' | 'medium' | 'high';
  description: string;
  evidence: Record<string, unknown>;
}

// Offline capture types
export interface OfflineCapture {
  type: 'selfie' | 'gps' | 'document';
  data: unknown;
  timestamp: number;
  deviceFingerprint?: DeviceFingerprint;
}
