# Credence SDK

Official TypeScript/JavaScript SDK for the Credence API - Identity verification and trust scoring platform.

[![npm version](https://badge.fury.io/js/credence-sdk.svg)](https://badge.fury.io/js/credence-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/%3C%2F%3E-TypeScript-%230074c1.svg)](http://www.typescriptlang.org/)

## Features

- 🔐 **Dual Authentication**: Support for both server-side (API key) and client-side (JWT token) authentication
- 🌐 **Universal**: Works in both browser and Node.js environments
- 📱 **Offline-First**: Built-in offline queue with automatic sync when connection is restored
- ⚡ **Real-time Events**: WebSocket and Server-Sent Events support for live updates
- 🔄 **Auto-Retry**: Intelligent retry logic with exponential backoff for transient errors
- 🎯 **TypeScript**: Full type safety with comprehensive TypeScript definitions
- 🧪 **Sandbox Mode**: Built-in mock data for development and testing
- 📊 **Trust Scoring**: Advanced AI-powered fraud detection and trust scoring

## Installation

```bash
npm install credence-sdk
```

```bash
yarn add credence-sdk
```

```bash
pnpm add credence-sdk
```

## Quick Start

### Server-side Usage (Node.js)

```typescript
import { CredenceSDK } from 'credence-sdk';

// Initialize with API key for server-side operations
const credence = new CredenceSDK({
  apiKey: 'your-api-key',
  sandbox: true // Use sandbox environment for testing
});

// Initialize a verification session
const verification = await credence.initVerification({
  userId: 'user-123',
  rulesProfile: 'banking',
  callbackUrl: 'https://your-app.com/webhook'
});

console.log('Verification ID:', verification.id);
console.log('Client Token:', verification.clientToken);
```

### Client-side Usage (Browser)

```typescript
import { CredenceSDK } from 'credence-sdk';

// Initialize with client token (obtained from your server)
const credence = new CredenceSDK({
  clientToken: 'client-jwt-token-from-server',
  sandbox: true
});

// Upload biometric data
const fileInput = document.getElementById('selfie') as HTMLInputElement;
const file = fileInput.files[0];

await credence.uploadBiometric(
  'verification-id',
  file,
  'selfie',
  {
    userAgent: navigator.userAgent,
    screenResolution: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    platform: navigator.platform
  }
);
```

## Configuration Options

```typescript
interface CredenceConfig {
  // Authentication (choose one)
  apiKey?: string;           // For server-side operations
  clientToken?: string;      // For client-side operations
  
  // Environment
  baseUrl?: string;          // Custom API base URL
  sandbox?: boolean;         // Use sandbox environment (default: false)
  mock?: boolean;            // Enable mock responses (default: false)
  
  // Hooks for debugging and monitoring
  onRequest?: (config: RequestConfig) => void | Promise<void>;
  onResponse?: (response: Response) => void | Promise<void>;
  onError?: (error: CredenceError) => void | Promise<void>;
}
```

### Environment URLs

- **Production**: `https://api.credence.xyz/v1`
- **Sandbox**: `https://sandbox.api.credence.xyz/v1`

## API Methods

### Verification Management

#### `initVerification(payload)` (Server-side only)

Initialize a new verification session.

```typescript
const verification = await credence.initVerification({
  userId: 'user-123',
  rulesProfile: 'banking', // 'banking' | 'marketplace' | 'micro-lending'
  metadata: {
    customerType: 'premium',
    riskLevel: 'low'
  },
  callbackUrl: 'https://your-app.com/webhook',
  expiresAt: '2024-01-01T00:00:00Z'
});
```

#### `getVerificationStatus(id)`

Get the current status of a verification.

```typescript
const status = await credence.getVerificationStatus('verification-id');
console.log('Status:', status.status);
console.log('Completed steps:', status.completedSteps);
console.log('Trust score:', status.trustScore);
```

#### `searchVerifications(query)` (Server-side only)

Search and filter verifications.

```typescript
const results = await credence.searchVerifications({
  userId: 'user-123',
  status: 'completed',
  createdAfter: '2023-01-01T00:00:00Z',
  limit: 50,
  offset: 0
});
```

### Biometric Verification

#### `uploadBiometric(id, file, type, deviceFingerprint?, signedAttestation?)`

Upload biometric data for verification.

```typescript
// Browser example
const file = document.getElementById('selfie').files[0];
await credence.uploadBiometric(
  'verification-id',
  file,
  'selfie', // 'selfie' | 'liveness' | 'voice' | 'fingerprint'
  {
    userAgent: navigator.userAgent,
    screenResolution: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    platform: navigator.platform,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: (navigator as any).deviceMemory,
    colorDepth: screen.colorDepth,
    pixelRatio: window.devicePixelRatio
  }
);

// Node.js example
import fs from 'fs';
const imageBuffer = fs.readFileSync('selfie.jpg');
await credence.uploadBiometric('verification-id', imageBuffer, 'selfie');
```

### Device Fingerprinting

#### `uploadDeviceFingerprint(id, payload)`

Upload device fingerprint data.

```typescript
await credence.uploadDeviceFingerprint('verification-id', {
  userAgent: navigator.userAgent,
  screenResolution: `${screen.width}x${screen.height}`,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  language: navigator.language,
  platform: navigator.platform,
  hardwareConcurrency: navigator.hardwareConcurrency,
  deviceMemory: (navigator as any).deviceMemory,
  colorDepth: screen.colorDepth,
  pixelRatio: window.devicePixelRatio,
  touchSupport: 'ontouchstart' in window,
  webglVendor: getWebGLVendor(),
  webglRenderer: getWebGLRenderer(),
  audioFingerprint: await generateAudioFingerprint(),
  canvasFingerprint: generateCanvasFingerprint(),
  fontsFingerprint: generateFontsFingerprint()
});
```

### Address Verification

#### `uploadAddress(id, payloadOrFile)`

Upload address verification document or extracted data.

```typescript
// Upload document file
const file = document.getElementById('utility-bill').files[0];
await credence.uploadAddress('verification-id', {
  type: 'utility_bill',
  file: file
});

// Upload extracted data
await credence.uploadAddress('verification-id', {
  type: 'utility_bill',
  extractedData: {
    fullName: 'John Doe',
    address: '123 Main St',
    city: 'New York',
    state: 'NY',
    postalCode: '10001',
    country: 'US',
    documentDate: '2023-12-01'
  }
});
```

### Micro-Transaction Verification

#### `initMicroTx(id, payload)`

Initialize micro-transaction verification.

```typescript
const microTx = await credence.initMicroTx('verification-id', {
  walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96DfbBfC88',
  blockchain: 'ethereum', // 'ethereum' | 'polygon' | 'bsc' | 'arbitrum'
  amount: '1000000000000000' // Optional: amount in wei (default: 0.001 ETH)
});

console.log('Send', microTx.amount, 'wei to', microTx.toAddress);
console.log('Transaction ID:', microTx.txId);
```

#### `checkMicroTx(id, txId)`

Check micro-transaction status.

```typescript
const status = await credence.checkMicroTx('verification-id', 'tx-id');
console.log('Status:', status.status);
console.log('Transaction Hash:', status.transactionHash);
console.log('Confirmations:', status.confirmations);
```

### Trust Scoring

#### `getTrustScore(id)`

Get AI-powered trust score and factors.

```typescript
const trustScore = await credence.getTrustScore('verification-id');
console.log('Score:', trustScore.score);
console.log('Factors:', trustScore.factors);

trustScore.factors.forEach(factor => {
  console.log(`${factor.type}: ${factor.value} (weight: ${factor.weight})`);
  console.log(`Description: ${factor.description}`);
});
```

### AI Insights (Optional)

#### `getAIInsights(id)`

Get AI-powered fraud detection insights.

```typescript
const insights = await credence.getAIInsights('verification-id');
console.log('Risk Score:', insights.riskScore);
console.log('Confidence:', insights.confidence);

insights.fraudSignals.forEach(signal => {
  console.log(`${signal.type} (${signal.severity}): ${signal.description}`);
});

console.log('Recommendations:', insights.recommendations);
```

## Offline-First Mode

The SDK includes built-in offline support for areas with poor connectivity.

### Offline Capture Methods

```typescript
// Capture data offline (stored in local queue)
await credence.captureSelfie(blob);
await credence.captureGPS(latitude, longitude);
await credence.captureDocs(file, 'passport');

// Sync when connection is restored
const result = await credence.sync();
console.log('Synced', result.synced, 'items');
```

### Manual Sync

```typescript
// Get queued actions
const queue = await credence.offlineQueue.getQueuedActions();
console.log('Queued actions:', queue.length);

// Sync specific verification
await credence.syncOffline('verification-id', queue);

// Clear queue after successful sync
await credence.offlineQueue.clearQueue();
```

## Real-time Events

Subscribe to real-time updates via WebSocket or Server-Sent Events.

```typescript
// Subscribe to verification updates
credence.subscribe('verification.updated', (event) => {
  console.log('Verification updated:', event.data);
  // Update UI with new status
});

// Subscribe to trust score updates
credence.subscribe('trustscore.updated', (event) => {
  console.log('Trust score updated:', event.data);
  // Update trust score display
});

// Unsubscribe
credence.unsubscribe('verification.updated');

// Check connection status
const status = credence.eventManager.getConnectionStatus();
console.log('Connected:', status.connected);
console.log('Connection type:', status.type); // 'websocket' | 'sse'
```

## Error Handling

The SDK provides comprehensive error handling with custom error types.

```typescript
import { CredenceError, ERROR_CODES } from 'credence-sdk';

try {
  await credence.getTrustScore('invalid-id');
} catch (error) {
  if (error instanceof CredenceError) {
    console.log('Error code:', error.code);
    console.log('Status code:', error.statusCode);
    console.log('Details:', error.details);
    
    switch (error.code) {
      case ERROR_CODES.VERIFICATION_NOT_FOUND:
        // Handle not found
        break;
      case ERROR_CODES.RATE_LIMITED:
        // Handle rate limiting
        break;
      case ERROR_CODES.UNAUTHORIZED:
        // Handle auth error
        break;
    }
  }
}
```

### Error Codes

Common error codes include:

- `INVALID_CONFIG` - SDK configuration error
- `UNAUTHORIZED` - Authentication failed
- `FORBIDDEN` - Insufficient permissions
- `VALIDATION_ERROR` - Request validation failed
- `VERIFICATION_NOT_FOUND` - Verification ID not found
- `VERIFICATION_EXPIRED` - Verification session expired
- `RATE_LIMITED` - Rate limit exceeded
- `NETWORK_ERROR` - Network connectivity issue
- `INTERNAL_SERVER_ERROR` - Server error

### Retry Logic

The SDK automatically retries transient errors with exponential backoff:

```typescript
import { RetryManager, DEFAULT_RETRY_OPTIONS } from 'credence-sdk';

// Custom retry configuration
const customRetryOptions = {
  maxAttempts: 5,
  baseDelay: 2000,
  maxDelay: 30000,
  backoffFactor: 2,
  retryableErrors: [
    ERROR_CODES.NETWORK_ERROR,
    ERROR_CODES.RATE_LIMITED,
    ERROR_CODES.INTERNAL_SERVER_ERROR
  ]
};

// Use with any async operation
const result = await RetryManager.withRetry(
  () => credence.getTrustScore('verification-id'),
  customRetryOptions
);
```

## Development and Testing

### Sandbox Mode

Enable sandbox mode for development:

```typescript
const credence = new CredenceSDK({
  apiKey: 'your-sandbox-api-key',
  sandbox: true,
  mock: true // Enable mock responses for faster development
});
```

### Mock Mode

When `mock: true` is enabled, the SDK returns realistic mock data without making API calls:

```typescript
const credence = new CredenceSDK({
  apiKey: 'test-key',
  sandbox: true,
  mock: true
});

// Returns mock data instantly
const verification = await credence.initVerification({
  userId: 'test-user'
});
// verification.id = 'mock-verification-1234567890'
// verification.clientToken = 'mock-client-token-abc123'
```

### Debugging

Use hooks to monitor SDK behavior:

```typescript
const credence = new CredenceSDK({
  apiKey: 'your-api-key',
  onRequest: (config) => {
    console.log('Request:', config.method, config.url);
  },
  onResponse: (response) => {
    console.log('Response:', response.status, response.statusText);
  },
  onError: (error) => {
    console.error('SDK Error:', error.code, error.message);
  }
});
```

## TypeScript Support

The SDK is written in TypeScript and provides comprehensive type definitions:

```typescript
import { 
  CredenceSDK, 
  CredenceConfig,
  InitVerificationPayload,
  VerificationStatus,
  TrustScoreResponse,
  BiometricType,
  RulesProfile 
} from 'credence-sdk';

// Full type safety
const config: CredenceConfig = {
  apiKey: 'your-api-key',
  sandbox: true
};

const sdk = new CredenceSDK(config);

// Typed responses
const verification: InitVerificationResponse = await sdk.initVerification({
  userId: 'user-123',
  rulesProfile: 'banking' as RulesProfile
});
```

## Browser Support

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## Node.js Support

- Node.js 16+

## License

MIT License - see [LICENSE](LICENSE) file for details.

## 📚 Documentation

### SDK Documentation
This README provides comprehensive SDK usage examples and configuration options.

### API Documentation
Complete OpenAPI/Swagger documentation is available:

- **Interactive API Docs**: Open `docs/index.html` in your browser
- **OpenAPI Spec**: `docs/openapi.yaml` - Complete API specification
- **Documentation Guide**: `docs/README.md` - Detailed API documentation

#### Viewing API Documentation

```bash
# Serve interactive documentation
npm run docs:serve

# Build static HTML documentation
npm run docs:build

# Validate API specification
npm run docs:validate

# Start mock API server for testing
npm run docs:mock
```

The API documentation includes:
- Complete endpoint reference with examples
- Authentication guides (API key + Bearer token)
- Request/response schemas with validation
- Real-time event streaming documentation
- Offline synchronization patterns
- AI insights and fraud detection endpoints

## Support

- SDK Documentation: This README and inline code comments
- API Documentation: `docs/` directory with OpenAPI specification
- Live API Reference: [https://api.credence.xyz/docs](https://api.credence.xyz/docs)
- Developer Portal: [https://docs.credence.xyz](https://docs.credence.xyz)
- Support: [support@credence.xyz](mailto:support@credence.xyz)
- Issues: [GitHub Issues](https://github.com/credence/credence-sdk/issues)

## Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

---

Made with ❤️ by the Credence team
