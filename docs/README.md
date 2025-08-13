# Credence API Documentation

This directory contains comprehensive API documentation for the Credence Identity Verification Platform.

## 📋 Documentation Files

- **[openapi.yaml](./openapi.yaml)** - Complete OpenAPI 3.0 specification
- **[API Reference](#api-reference)** - Interactive API documentation
- **[Authentication Guide](#authentication)** - Authentication methods and examples
- **[SDK Integration](#sdk-integration)** - How to use with the Credence SDK

## 🚀 Quick Start

### 1. View Interactive Documentation

You can view the interactive API documentation in several ways:

#### Option A: Swagger UI (Recommended)
```bash
# Install swagger-ui-serve globally
npm install -g swagger-ui-serve

# Serve the documentation
swagger-ui-serve docs/openapi.yaml
```

Then open http://localhost:3000 in your browser.

#### Option B: Redoc
```bash
# Install redoc-cli globally
npm install -g redoc-cli

# Generate static HTML documentation
redoc-cli build docs/openapi.yaml --output docs/api-reference.html

# Or serve it directly
redoc-cli serve docs/openapi.yaml
```

#### Option C: Online Swagger Editor
1. Go to https://editor.swagger.io/
2. Copy the contents of `openapi.yaml`
3. Paste it into the editor

### 2. Test the API

#### Using curl
```bash
# Initialize a verification (server-side)
curl -X POST https://sandbox.api.credence.xyz/v1/verification/init \
  -H "x-api-key: your-api-key" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "rulesProfile": "banking",
    "callbackUrl": "https://your-app.com/webhook"
  }'

# Get verification status (client-side)
curl -X GET https://sandbox.api.credence.xyz/v1/verification/ver_1234567890abcdef \
  -H "Authorization: Bearer your-client-token"
```

#### Using the SDK
```typescript
import { CredenceSDK } from 'credence-sdk';

// Server-side initialization
const credence = new CredenceSDK({
  apiKey: 'your-api-key',
  sandbox: true
});

const verification = await credence.initVerification({
  userId: 'user-123',
  rulesProfile: 'banking'
});

// Client-side operations
const clientCredence = new CredenceSDK({
  clientToken: verification.clientToken,
  sandbox: true
});

const status = await clientCredence.getVerificationStatus(verification.id);
```

## 🔐 Authentication

The Credence API uses two authentication methods:

### Server-side Authentication (API Key)
- **Header**: `x-api-key: your-api-key`
- **Use case**: Server-to-server operations, administrative functions
- **Endpoints**: `/verification/init`, `/verification/search`, `/verification/{id}/referee`

### Client-side Authentication (Bearer Token)
- **Header**: `Authorization: Bearer <clientToken>`
- **Use case**: Client applications, user-facing operations
- **Token source**: Obtained from `/verification/init` response
- **Endpoints**: All other verification endpoints

### Example Authentication Flow

```typescript
// 1. Server initializes verification
const serverSDK = new CredenceSDK({ apiKey: 'your-api-key' });
const verification = await serverSDK.initVerification({
  userId: 'user-123',
  rulesProfile: 'banking'
});

// 2. Pass clientToken to client application
const clientToken = verification.clientToken;

// 3. Client uses token for subsequent operations
const clientSDK = new CredenceSDK({ clientToken });
await clientSDK.uploadBiometric(verification.id, file, 'selfie');
```

## 🏗️ API Architecture

### Base URLs
- **Production**: `https://api.credence.xyz/v1`
- **Sandbox**: `https://sandbox.api.credence.xyz/v1`

### Request/Response Format
- **Content-Type**: `application/json` (except file uploads)
- **File Uploads**: `multipart/form-data`
- **Date Format**: ISO 8601 (`2024-01-01T12:00:00Z`)
- **Error Format**: Consistent error objects with `code`, `message`, and `details`

### Rate Limiting
- **Limit**: Varies by endpoint and plan
- **Headers**: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
- **Response**: `429 Too Many Requests` when exceeded

## 📊 Verification Flow

### Typical Verification Process

1. **Initialize** (`POST /verification/init`)
   - Server creates verification session
   - Returns client token for subsequent operations

2. **Collect Data** (Client-side)
   - Upload biometric data (`POST /verification/{id}/biometric`)
   - Submit device fingerprint (`POST /verification/{id}/device`)
   - Upload address documents (`POST /verification/{id}/address`)
   - Complete micro-transaction (`POST /verification/{id}/microtx/init`)

3. **Monitor Progress**
   - Check status (`GET /verification/{id}`)
   - Subscribe to events (`GET /events/stream`)
   - Get trust score (`GET /verification/{id}/trust-score`)

4. **Review Results**
   - Get AI insights (`GET /verification/{id}/insights`)
   - Search verifications (`GET /verification/search`)

### Rules Profiles

Different verification requirements based on use case:

- **banking**: Strict KYC requirements (biometric + address + micro-tx)
- **marketplace**: Moderate verification (biometric + device fingerprint)
- **micro-lending**: Basic verification (biometric + device fingerprint)

## 🔄 Real-time Events

Subscribe to real-time updates using Server-Sent Events:

```javascript
const eventSource = new EventSource(
  'https://api.credence.xyz/v1/events/stream?verificationId=ver_123',
  {
    headers: {
      'Authorization': 'Bearer your-client-token'
    }
  }
);

eventSource.addEventListener('verification.updated', (event) => {
  const data = JSON.parse(event.data);
  console.log('Verification updated:', data);
});

eventSource.addEventListener('trustscore.updated', (event) => {
  const data = JSON.parse(event.data);
  console.log('Trust score updated:', data);
});
```

## 🌐 Offline Support

The API supports offline-first applications:

1. **Queue Actions**: Store actions locally when offline
2. **Sync When Online**: Use `POST /verification/{id}/sync` to upload queued actions
3. **SDK Support**: The Credence SDK handles offline queuing automatically

```typescript
// SDK automatically queues when offline
await credence.uploadBiometric(id, file, 'selfie'); // Queued if offline

// Sync when connection is restored
await credence.syncOffline(id, queuedActions);
```

## 🛠️ Development Tools

### Generate Client SDKs

Use the OpenAPI specification to generate client libraries:

```bash
# Generate TypeScript client
npx @openapitools/openapi-generator-cli generate \
  -i docs/openapi.yaml \
  -g typescript-fetch \
  -o generated/typescript-client

# Generate Python client
npx @openapitools/openapi-generator-cli generate \
  -i docs/openapi.yaml \
  -g python \
  -o generated/python-client

# Generate Go client
npx @openapitools/openapi-generator-cli generate \
  -i docs/openapi.yaml \
  -g go \
  -o generated/go-client
```

### Validate API Specification

```bash
# Install swagger-codegen-cli
npm install -g swagger-codegen-cli

# Validate the OpenAPI spec
swagger-codegen-cli validate -i docs/openapi.yaml
```

### Mock Server for Testing

```bash
# Install prism (API mocking tool)
npm install -g @stoplight/prism-cli

# Start mock server
prism mock docs/openapi.yaml --port 4010

# Test against mock server
curl http://localhost:4010/verification/init
```

## 📝 Examples

### Complete Verification Flow

```typescript
import { CredenceSDK } from 'credence-sdk';

async function completeVerification() {
  // 1. Server initializes verification
  const serverSDK = new CredenceSDK({
    apiKey: process.env.CREDENCE_API_KEY,
    sandbox: true
  });

  const verification = await serverSDK.initVerification({
    userId: 'user-123',
    rulesProfile: 'banking',
    callbackUrl: 'https://myapp.com/webhook'
  });

  // 2. Client performs verification steps
  const clientSDK = new CredenceSDK({
    clientToken: verification.clientToken,
    sandbox: true
  });

  // Upload selfie
  const selfieFile = new File([...], 'selfie.jpg', { type: 'image/jpeg' });
  await clientSDK.uploadBiometric(verification.id, selfieFile, 'selfie');

  // Submit device fingerprint
  await clientSDK.uploadDeviceFingerprint(verification.id, {
    userAgent: navigator.userAgent,
    screenResolution: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    platform: navigator.platform
  });

  // Upload address document
  const billFile = new File([...], 'utility-bill.pdf', { type: 'application/pdf' });
  await clientSDK.uploadAddress(verification.id, {
    type: 'utility_bill',
    file: billFile
  });

  // Initialize micro-transaction
  const microTx = await clientSDK.initMicroTx(verification.id, {
    walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96590c6C87',
    blockchain: 'ethereum'
  });

  // Check final status
  const finalStatus = await clientSDK.getVerificationStatus(verification.id);
  const trustScore = await clientSDK.getTrustScore(verification.id);

  console.log('Verification completed:', {
    status: finalStatus.status,
    trustScore: trustScore.score
  });
}
```

## 🆘 Support

- **Documentation**: [https://docs.credence.xyz](https://docs.credence.xyz)
- **API Reference**: [https://api.credence.xyz/docs](https://api.credence.xyz/docs)
- **Support Email**: [support@credence.xyz](mailto:support@credence.xyz)
- **GitHub Issues**: [https://github.com/credence/credence-sdk/issues](https://github.com/credence/credence-sdk/issues)

## 📄 License

This documentation is licensed under MIT License - see the [LICENSE](../LICENSE) file for details.
