// Main SDK export
import { CredenceSDK } from './credence-sdk';
export { CredenceSDK } from './credence-sdk';

// Type exports
export type {
  CredenceConfig,
  AuthMode,
  RulesProfile,
  BiometricType,
  CredenceErrorDetails,
  InitVerificationPayload,
  InitVerificationResponse,
  BiometricUploadPayload,
  DeviceFingerprint,
  AddressUploadPayload,
  MicroTxInitPayload,
  MicroTxInitResponse,
  MicroTxStatus,
  RefereeInvitePayload,
  TrustScoreResponse,
  TrustScoreFactor,
  VerificationStatus,
  SearchVerificationsQuery,
  SearchVerificationsResponse,
  QueuedAction,
  SyncOfflinePayload,
  EventType,
  EventCallback,
  CredenceEvent,
  AIInsightsResponse,
  FraudSignal,
  OfflineCapture
} from './types';

// Error exports
export { CredenceError } from './types';
export {
  ERROR_CODES,
  ErrorFactory,
  RetryManager,
  ErrorReporter,
  safeAsync,
  DEFAULT_RETRY_OPTIONS
} from './errors';
export type { ErrorCode, RetryOptions } from './errors';

// Utility exports
export { OfflineQueue } from './offline-queue';
export { EventManager } from './events';

// Community verification exports
export { CommunityVerificationService } from './community-verification';
export type {
  Community,
  TrustAnchor,
  CommunityMember,
  LivelihoodVerification,
  CommunityAttestation,
  CommunityVerificationRequest,
  ProgressiveTrustLevel
} from './community-verification';

// Geospatial verification exports
export { GeospatialVerificationService } from './geospatial-verification';
export type {
  SatelliteImageryAnalysis,
  GeospatialVerificationRequest,
  LocationConsistencyAnalysis,
  MarketActivityAnalysis
} from './geospatial-verification';

// AI service exports
export { AIService } from './ai-service';
export type { VerificationData, GroqConfig } from './ai-service';

// Default export
export default CredenceSDK;
