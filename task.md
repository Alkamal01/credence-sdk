You are an expert TypeScript/JavaScript SDK developer. Build an npm-ready browser & Node.js SDK for the "Credence" API based on the following MVP spec. The goal is to make it production-like, but lean enough for a fast launch.

API Base URLs:
- Prod: https://api.credence.xyz/v1
- Sandbox: https://sandbox.api.credence.xyz/v1

Auth:
- Partner/server calls use `x-api-key`
- Client/browser calls use `Bearer <clientToken>` (JWT)
- Partner obtains clientToken via `POST /v1/verification/init`

Core features for v0.1.0:
1. **Constructor & Config**
   - Accepts config `{ apiKey?, clientToken?, baseUrl?, sandbox?, onRequest?, onResponse?, onError? }`
   - If `sandbox` is true → auto-use sandbox base URL
   - If apiKey present → server mode; if clientToken present → client mode
   - Option to set logging hooks for debugging

2. **Methods**
   - `initVerification(payload)` → POST `/verification/init` (server mode)
   - `uploadBiometric(id, file, type, deviceFingerprint?, signedAttestation?)` → POST `/verification/{id}/biometric`
   - `uploadDeviceFingerprint(id, payload)` → POST `/verification/{id}/device`
   - `uploadAddress(id, payloadOrFile)` → POST `/verification/{id}/address`
   - `initMicroTx(id, payload)` → POST `/verification/{id}/microtx/init`
   - `checkMicroTx(id, txId)` → GET `/verification/{id}/microtx/{txId}`
   - `inviteReferee(id, payload)` → POST `/verification/{id}/referee` (server mode)
   - `getTrustScore(id)` → GET `/verification/{id}/trust-score`
   - `syncOffline(id, attestationsQueue)` → POST `/verification/{id}/sync`
   - `getVerificationStatus(id)` → GET `/verification/{id}`
   - `searchVerifications(queryParams)` → GET `/verification/search`

3. **Offline-first Mode**
   - Maintain a local queue (IndexedDB in browser, local JSON file in Node.js)
   - Methods like `captureSelfie()`, `captureGPS()`, `captureDocs()` push to queue if offline
   - `sync()` method flushes queued actions when online
   - Works offline-first for rural areas (syncs when connection is back)

4. **Configurable Verification Rules**
   - Allow optional `{ rulesProfile: 'banking' | 'marketplace' | 'micro-lending' }` in `initVerification`
   - Rules affect which verification steps are required

5. **Open Sandbox**
   - Built-in mode for developers: auto-populates dummy payloads if `sandbox: true` and `mock: true`

6. **Error Handling**
   - Throw `CredenceError` with `{ code, message, details }`
   - Auto-retry transient errors (HTTP 429, 5xx) with exponential backoff

7. **Real-time Events**
   - Add `subscribe(eventType, callback)` for WebSocket or SSE (`/events/stream`)
   - Supported events: `verification.updated`, `trustscore.updated`
   - Auto-reconnect on dropped connection

8. **AI/RAG Hook (Optional)**
   - Provide `getAIInsights(id)` → calls `/verification/{id}/insights` for AI-based fraud signals

9. **Build Requirements**
   - Written in TypeScript
   - Output compiled JS + type definitions
   - Target ES2020
   - No heavy HTTP libraries (use native fetch/WebSocket)
   - Provide README.md with install, config, and examples
   - Include unit tests with Jest for all methods

Deliverables:
- `/src/index.ts` (main SDK class)
- `/src/offlineQueue.ts` (offline storage utilities)
- `/src/types.ts` (type definitions for API payloads and responses)
- `/src/events.ts` (WebSocket/SSE handling)
- `/tests/` (Jest unit tests)
- `package.json` ready for npm publish
- README.md with install instructions, configuration options, and usage examples

Expected Output:
Output the complete codebase inline, with each file clearly labeled.
