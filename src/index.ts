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

// Default export
export default CredenceSDK;
