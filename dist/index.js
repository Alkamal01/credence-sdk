'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

class CredenceError extends Error {
    constructor(message, code, details, statusCode) {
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

// IndexedDB implementation for browsers
class IndexedDBStorage {
    constructor() {
        this.dbName = 'credence-sdk';
        this.storeName = 'offline-queue';
        this.version = 1;
    }
    async getDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.storeName)) {
                    db.createObjectStore(this.storeName);
                }
            };
        });
    }
    async getItem(key) {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.get(key);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result || null);
        });
    }
    async setItem(key, value) {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.put(value, key);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    }
    async removeItem(key) {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.delete(key);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    }
}
// File system implementation for Node.js
class FileSystemStorage {
    constructor() {
        // Dynamic import to avoid issues in browser environments
        const path = require('path');
        const os = require('os');
        this.filePath = path.join(os.tmpdir(), 'credence-sdk-queue.json');
    }
    async getItem(key) {
        try {
            const fs = require('fs').promises;
            const data = await fs.readFile(this.filePath, 'utf8');
            const parsed = JSON.parse(data);
            return parsed[key] || null;
        }
        catch (error) {
            // File doesn't exist or is invalid
            return null;
        }
    }
    async setItem(key, value) {
        const fs = require('fs').promises;
        let data = {};
        try {
            const existing = await fs.readFile(this.filePath, 'utf8');
            data = JSON.parse(existing);
        }
        catch {
            // File doesn't exist, start with empty object
        }
        data[key] = value;
        await fs.writeFile(this.filePath, JSON.stringify(data, null, 2));
    }
    async removeItem(key) {
        const fs = require('fs').promises;
        try {
            const existing = await fs.readFile(this.filePath, 'utf8');
            const data = JSON.parse(existing);
            delete data[key];
            await fs.writeFile(this.filePath, JSON.stringify(data, null, 2));
        }
        catch {
            // File doesn't exist, nothing to remove
        }
    }
}
class OfflineQueue {
    constructor() {
        this.queueKey = 'credence-offline-queue';
        // Detect environment and use appropriate storage
        if (typeof window !== 'undefined' && window.indexedDB) {
            this.storage = new IndexedDBStorage();
        }
        else if (typeof require !== 'undefined') {
            this.storage = new FileSystemStorage();
        }
        else {
            // Fallback to localStorage for older browsers
            this.storage = {
                async getItem(key) {
                    return localStorage.getItem(key);
                },
                async setItem(key, value) {
                    localStorage.setItem(key, value);
                },
                async removeItem(key) {
                    localStorage.removeItem(key);
                }
            };
        }
    }
    async addAction(method, url, payload, maxRetries = 3) {
        const action = {
            id: this.generateId(),
            method,
            url,
            payload,
            timestamp: Date.now(),
            retryCount: 0,
            maxRetries
        };
        const existingQueue = await this.getQueuedActions();
        existingQueue.push(action);
        await this.storage.setItem(this.queueKey, JSON.stringify(existingQueue));
    }
    async getQueuedActions() {
        const queueData = await this.storage.getItem(this.queueKey);
        if (!queueData) {
            return [];
        }
        try {
            return JSON.parse(queueData);
        }
        catch {
            return [];
        }
    }
    async removeAction(actionId) {
        const queue = await this.getQueuedActions();
        const filteredQueue = queue.filter(action => action.id !== actionId);
        if (filteredQueue.length === 0) {
            await this.storage.removeItem(this.queueKey);
        }
        else {
            await this.storage.setItem(this.queueKey, JSON.stringify(filteredQueue));
        }
    }
    async updateActionRetryCount(actionId) {
        const queue = await this.getQueuedActions();
        const action = queue.find(a => a.id === actionId);
        if (action) {
            action.retryCount++;
            await this.storage.setItem(this.queueKey, JSON.stringify(queue));
        }
    }
    async clearQueue() {
        await this.storage.removeItem(this.queueKey);
    }
    async getQueueSize() {
        const queue = await this.getQueuedActions();
        return queue.length;
    }
    async getOldestAction() {
        const queue = await this.getQueuedActions();
        if (queue.length === 0) {
            return null;
        }
        return queue.reduce((oldest, current) => current.timestamp < oldest.timestamp ? current : oldest);
    }
    async getActionsByMethod(method) {
        const queue = await this.getQueuedActions();
        return queue.filter(action => action.method === method);
    }
    async cleanupExpiredActions(maxAge = 7 * 24 * 60 * 60 * 1000) {
        const queue = await this.getQueuedActions();
        const now = Date.now();
        const validActions = queue.filter(action => (now - action.timestamp) < maxAge);
        const removedCount = queue.length - validActions.length;
        if (removedCount > 0) {
            if (validActions.length === 0) {
                await this.storage.removeItem(this.queueKey);
            }
            else {
                await this.storage.setItem(this.queueKey, JSON.stringify(validActions));
            }
        }
        return removedCount;
    }
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }
    // Utility method to check if we're online
    isOnline() {
        if (typeof navigator !== 'undefined' && 'onLine' in navigator) {
            return navigator.onLine;
        }
        // In Node.js, assume we're online unless explicitly checking network
        return true;
    }
    // Set up online/offline event listeners (browser only)
    setupNetworkListeners(onOnline, onOffline) {
        if (typeof window !== 'undefined') {
            if (onOnline) {
                window.addEventListener('online', onOnline);
            }
            if (onOffline) {
                window.addEventListener('offline', onOffline);
            }
        }
    }
}

class EventManager {
    constructor(baseUrl, authHeaders) {
        this.subscriptions = new Map();
        this.websocket = null;
        this.eventSource = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000; // Start with 1 second
        this.isConnecting = false;
        this.connectionType = null;
        this.baseUrl = baseUrl;
        this.authHeaders = authHeaders;
    }
    subscribe(eventType, callback) {
        if (!this.subscriptions.has(eventType)) {
            this.subscriptions.set(eventType, []);
        }
        const callbacks = this.subscriptions.get(eventType);
        callbacks.push(callback);
        // Start connection if this is the first subscription
        if (this.getTotalSubscriptions() === 1) {
            this.connect();
        }
    }
    unsubscribe(eventType, callback) {
        const callbacks = this.subscriptions.get(eventType);
        if (!callbacks)
            return;
        if (callback) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
        else {
            // Remove all callbacks for this event type
            callbacks.length = 0;
        }
        // Clean up empty arrays
        if (callbacks.length === 0) {
            this.subscriptions.delete(eventType);
        }
        // Disconnect if no more subscriptions
        if (this.getTotalSubscriptions() === 0) {
            this.disconnect();
        }
    }
    getTotalSubscriptions() {
        let total = 0;
        for (const callbacks of this.subscriptions.values()) {
            total += callbacks.length;
        }
        return total;
    }
    async connect() {
        if (this.isConnecting || this.isConnected()) {
            return;
        }
        this.isConnecting = true;
        try {
            // Try WebSocket first, fall back to SSE
            if (await this.tryWebSocket()) {
                this.connectionType = 'websocket';
            }
            else if (await this.trySSE()) {
                this.connectionType = 'sse';
            }
            else {
                throw new Error('Neither WebSocket nor SSE connection could be established');
            }
            this.reconnectAttempts = 0;
            this.reconnectDelay = 1000;
        }
        catch (error) {
            console.error('Failed to establish event connection:', error);
            this.scheduleReconnect();
        }
        finally {
            this.isConnecting = false;
        }
    }
    async tryWebSocket() {
        return new Promise((resolve) => {
            try {
                const wsUrl = this.baseUrl.replace('http', 'ws') + '/events/stream';
                const ws = new WebSocket(wsUrl);
                const timeout = setTimeout(() => {
                    ws.close();
                    resolve(false);
                }, 5000);
                ws.onopen = () => {
                    clearTimeout(timeout);
                    // Send authentication
                    ws.send(JSON.stringify({
                        type: 'auth',
                        headers: this.authHeaders
                    }));
                    this.websocket = ws;
                    this.setupWebSocketHandlers();
                    resolve(true);
                };
                ws.onerror = () => {
                    clearTimeout(timeout);
                    resolve(false);
                };
            }
            catch (error) {
                resolve(false);
            }
        });
    }
    async trySSE() {
        return new Promise((resolve) => {
            try {
                // Create URL with auth headers as query params for SSE
                const sseUrl = new URL(this.baseUrl + '/events/stream');
                // Add auth headers as query parameters since SSE doesn't support custom headers
                if (this.authHeaders['x-api-key']) {
                    sseUrl.searchParams.set('apiKey', this.authHeaders['x-api-key']);
                }
                else if (this.authHeaders['Authorization']) {
                    sseUrl.searchParams.set('token', this.authHeaders['Authorization'].replace('Bearer ', ''));
                }
                const eventSource = new EventSource(sseUrl.toString());
                const timeout = setTimeout(() => {
                    eventSource.close();
                    resolve(false);
                }, 5000);
                eventSource.onopen = () => {
                    clearTimeout(timeout);
                    this.eventSource = eventSource;
                    this.setupSSEHandlers();
                    resolve(true);
                };
                eventSource.onerror = () => {
                    clearTimeout(timeout);
                    resolve(false);
                };
            }
            catch (error) {
                resolve(false);
            }
        });
    }
    setupWebSocketHandlers() {
        if (!this.websocket)
            return;
        this.websocket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleEvent(data);
            }
            catch (error) {
                console.error('Failed to parse WebSocket message:', error);
            }
        };
        this.websocket.onclose = () => {
            this.websocket = null;
            this.scheduleReconnect();
        };
        this.websocket.onerror = (error) => {
            console.error('WebSocket error:', error);
        };
    }
    setupSSEHandlers() {
        if (!this.eventSource)
            return;
        // Handle different event types
        this.eventSource.addEventListener('verification.updated', (event) => {
            this.handleEvent({
                type: 'verification.updated',
                data: JSON.parse(event.data),
                timestamp: new Date().toISOString()
            });
        });
        this.eventSource.addEventListener('trustscore.updated', (event) => {
            this.handleEvent({
                type: 'trustscore.updated',
                data: JSON.parse(event.data),
                timestamp: new Date().toISOString()
            });
        });
        this.eventSource.onmessage = (event) => {
            // Handle generic messages
            try {
                const data = JSON.parse(event.data);
                this.handleEvent(data);
            }
            catch (error) {
                console.error('Failed to parse SSE message:', error);
            }
        };
        this.eventSource.onerror = () => {
            this.eventSource = null;
            this.scheduleReconnect();
        };
    }
    handleEvent(event) {
        const callbacks = this.subscriptions.get(event.type);
        if (callbacks) {
            callbacks.forEach(callback => {
                try {
                    callback(event);
                }
                catch (error) {
                    console.error('Error in event callback:', error);
                }
            });
        }
    }
    scheduleReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('Max reconnection attempts reached');
            return;
        }
        if (this.getTotalSubscriptions() === 0) {
            // No active subscriptions, don't reconnect
            return;
        }
        this.reconnectAttempts++;
        const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), 30000);
        setTimeout(() => {
            this.connect();
        }, delay);
    }
    isConnected() {
        return (this.websocket?.readyState === WebSocket.OPEN) ||
            (this.eventSource?.readyState === EventSource.OPEN);
    }
    disconnect() {
        if (this.websocket) {
            this.websocket.close();
            this.websocket = null;
        }
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
        this.connectionType = null;
        this.reconnectAttempts = 0;
    }
    // Public methods for connection management
    getConnectionStatus() {
        return {
            connected: this.isConnected(),
            type: this.connectionType,
            attempts: this.reconnectAttempts
        };
    }
    forceReconnect() {
        this.disconnect();
        if (this.getTotalSubscriptions() > 0) {
            this.connect();
        }
    }
    // Cleanup method
    destroy() {
        this.subscriptions.clear();
        this.disconnect();
    }
}

class AIService {
    constructor(config) {
        this.config = {
            apiKey: config.apiKey,
            model: config.model || 'llama3-8b-8192',
            baseUrl: config.baseUrl || 'https://api.groq.com/openai/v1'
        };
    }
    /**
     * Analyze verification data for fraud signals using Groq AI
     */
    async analyzeFraudSignals(_verificationId, data) {
        const prompt = this.buildFraudAnalysisPrompt(data);
        try {
            const response = await this.callGroqAPI(prompt);
            return this.parseFraudAnalysisResponse(response);
        }
        catch (error) {
            console.error('AI fraud analysis failed:', error);
            // Return fallback analysis
            return this.getFallbackFraudAnalysis(data);
        }
    }
    /**
     * Calculate trust score using AI analysis
     */
    async calculateTrustScore(_verificationId, data) {
        const prompt = this.buildTrustScorePrompt(data);
        try {
            const response = await this.callGroqAPI(prompt);
            return this.parseTrustScoreResponse(response);
        }
        catch (error) {
            console.error('AI trust score calculation failed:', error);
            // Return fallback score
            return this.getFallbackTrustScore(data);
        }
    }
    /**
     * Analyze behavioral patterns for anomalies
     */
    async analyzeBehavioralPatterns(data) {
        if (!data.behavioralData) {
            return { anomalyScore: 0, patterns: [], confidence: 0 };
        }
        const prompt = this.buildBehavioralAnalysisPrompt(data.behavioralData);
        try {
            const response = await this.callGroqAPI(prompt);
            return this.parseBehavioralAnalysisResponse(response);
        }
        catch (error) {
            console.error('Behavioral analysis failed:', error);
            return { anomalyScore: 0, patterns: [], confidence: 0 };
        }
    }
    buildFraudAnalysisPrompt(data) {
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
    buildTrustScorePrompt(data) {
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
    buildBehavioralAnalysisPrompt(behavioralData) {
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
    async callGroqAPI(prompt) {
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
    parseFraudAnalysisResponse(response) {
        try {
            const parsed = JSON.parse(response);
            return {
                riskScore: parsed.riskScore || 0,
                fraudSignals: parsed.fraudSignals || [],
                recommendations: parsed.recommendations || [],
                confidence: parsed.confidence || 0
            };
        }
        catch (error) {
            console.error('Failed to parse fraud analysis response:', error);
            throw new Error('Invalid AI response format');
        }
    }
    parseTrustScoreResponse(response) {
        try {
            const parsed = JSON.parse(response);
            return {
                score: parsed.score || 0,
                version: parsed.version || '1.0',
                lastUpdated: parsed.lastUpdated || new Date().toISOString(),
                factors: parsed.factors || []
            };
        }
        catch (error) {
            console.error('Failed to parse trust score response:', error);
            throw new Error('Invalid AI response format');
        }
    }
    parseBehavioralAnalysisResponse(response) {
        try {
            const parsed = JSON.parse(response);
            return {
                anomalyScore: parsed.anomalyScore || 0,
                patterns: parsed.patterns || [],
                confidence: parsed.confidence || 0
            };
        }
        catch (error) {
            console.error('Failed to parse behavioral analysis response:', error);
            return { anomalyScore: 0, patterns: [], confidence: 0 };
        }
    }
    getFallbackFraudAnalysis(data) {
        // Simple rule-based fallback when AI is unavailable
        const signals = [];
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
    getFallbackTrustScore(data) {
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

// Error codes
const ERROR_CODES = {
    // Configuration errors
    INVALID_CONFIG: 'INVALID_CONFIG',
    INVALID_AUTH_MODE: 'INVALID_AUTH_MODE',
    MISSING_API_KEY: 'MISSING_API_KEY',
    MISSING_CLIENT_TOKEN: 'MISSING_CLIENT_TOKEN',
    // Network errors
    NETWORK_ERROR: 'NETWORK_ERROR',
    REQUEST_FAILED: 'REQUEST_FAILED',
    REQUEST_TIMEOUT: 'REQUEST_TIMEOUT',
    CONNECTION_FAILED: 'CONNECTION_FAILED',
    // Authentication errors
    UNAUTHORIZED: 'UNAUTHORIZED',
    FORBIDDEN: 'FORBIDDEN',
    TOKEN_EXPIRED: 'TOKEN_EXPIRED',
    INVALID_TOKEN: 'INVALID_TOKEN',
    // Validation errors
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    INVALID_PAYLOAD: 'INVALID_PAYLOAD',
    MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',
    INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
    FILE_TOO_LARGE: 'FILE_TOO_LARGE',
    // Business logic errors
    VERIFICATION_NOT_FOUND: 'VERIFICATION_NOT_FOUND',
    VERIFICATION_EXPIRED: 'VERIFICATION_EXPIRED',
    VERIFICATION_COMPLETED: 'VERIFICATION_COMPLETED',
    STEP_NOT_ALLOWED: 'STEP_NOT_ALLOWED',
    INSUFFICIENT_TRUST_SCORE: 'INSUFFICIENT_TRUST_SCORE',
    // Rate limiting
    RATE_LIMITED: 'RATE_LIMITED',
    QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
    // Server errors
    INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
    SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
    MAINTENANCE_MODE: 'MAINTENANCE_MODE',
    // Offline/sync errors
    OFFLINE_MODE: 'OFFLINE_MODE',
    SYNC_FAILED: 'SYNC_FAILED',
    QUEUE_FULL: 'QUEUE_FULL',
    // Unknown
    UNKNOWN_ERROR: 'UNKNOWN_ERROR'
};
// Error factory functions
class ErrorFactory {
    static createConfigError(message, details) {
        return new CredenceError(message, ERROR_CODES.INVALID_CONFIG, details);
    }
    static createAuthError(message, statusCode) {
        let code;
        switch (statusCode) {
            case 401:
                code = ERROR_CODES.UNAUTHORIZED;
                break;
            case 403:
                code = ERROR_CODES.FORBIDDEN;
                break;
            default:
                code = ERROR_CODES.INVALID_AUTH_MODE;
        }
        return new CredenceError(message, code, undefined, statusCode);
    }
    static createNetworkError(message, originalError) {
        return new CredenceError(message, ERROR_CODES.NETWORK_ERROR, originalError ? [{ message: originalError.message }] : undefined);
    }
    static createValidationError(message, field) {
        const details = field ? [{ field, message }] : [];
        return new CredenceError(message, ERROR_CODES.VALIDATION_ERROR, details);
    }
    static createRateLimitError(message, retryAfter) {
        const details = retryAfter
            ? [{ code: 'retry_after', message: `Retry after ${retryAfter} seconds` }]
            : [];
        return new CredenceError(message, ERROR_CODES.RATE_LIMITED, details, 429);
    }
    static fromHttpResponse(response, errorData) {
        let code;
        let message = errorData?.message || response.statusText || 'Request failed';
        switch (response.status) {
            case 400:
                code = ERROR_CODES.VALIDATION_ERROR;
                break;
            case 401:
                code = ERROR_CODES.UNAUTHORIZED;
                break;
            case 403:
                code = ERROR_CODES.FORBIDDEN;
                break;
            case 404:
                code = ERROR_CODES.VERIFICATION_NOT_FOUND;
                break;
            case 409:
                code = ERROR_CODES.VERIFICATION_COMPLETED;
                break;
            case 429:
                code = ERROR_CODES.RATE_LIMITED;
                break;
            case 500:
                code = ERROR_CODES.INTERNAL_SERVER_ERROR;
                break;
            case 502:
            case 503:
                code = ERROR_CODES.SERVICE_UNAVAILABLE;
                break;
            default:
                code = ERROR_CODES.REQUEST_FAILED;
        }
        return new CredenceError(message, errorData?.code || code, errorData?.details, response.status);
    }
}
const DEFAULT_RETRY_OPTIONS = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffFactor: 2,
    retryableErrors: [
        ERROR_CODES.NETWORK_ERROR,
        ERROR_CODES.REQUEST_TIMEOUT,
        ERROR_CODES.CONNECTION_FAILED,
        ERROR_CODES.RATE_LIMITED,
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        ERROR_CODES.SERVICE_UNAVAILABLE
    ]
};
class RetryManager {
    static isRetryableError(error, retryableErrors) {
        return retryableErrors.includes(error.code);
    }
    static calculateDelay(attempt, options) {
        const delay = options.baseDelay * Math.pow(options.backoffFactor, attempt - 1);
        return Math.min(delay, options.maxDelay);
    }
    static async withRetry(operation, options = {}) {
        const config = { ...DEFAULT_RETRY_OPTIONS, ...options };
        let lastError;
        for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
            try {
                return await operation();
            }
            catch (error) {
                lastError = error instanceof CredenceError
                    ? error
                    : new CredenceError(error instanceof Error ? error.message : 'Unknown error', ERROR_CODES.UNKNOWN_ERROR);
                // Don't retry on the last attempt or non-retryable errors
                if (attempt === config.maxAttempts ||
                    !this.isRetryableError(lastError, config.retryableErrors)) {
                    throw lastError;
                }
                // Wait before retrying
                const delay = this.calculateDelay(attempt, config);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        throw lastError;
    }
}
// Error logging and reporting utilities
class ErrorReporter {
    static logError(error) {
        this.errorLog.unshift(error);
        // Keep log size manageable
        if (this.errorLog.length > this.maxLogSize) {
            this.errorLog = this.errorLog.slice(0, this.maxLogSize);
        }
        // Log to console in development
        if (typeof process !== 'undefined' && process.env?.['NODE_ENV'] === 'development') {
            console.error('Credence SDK Error:', {
                code: error.code,
                message: error.message,
                details: error.details,
                statusCode: error.statusCode,
                stack: error.stack
            });
        }
    }
    static getErrorLog() {
        return [...this.errorLog];
    }
    static clearErrorLog() {
        this.errorLog = [];
    }
    static getErrorStats() {
        const byCode = {};
        this.errorLog.forEach(error => {
            byCode[error.code] = (byCode[error.code] || 0) + 1;
        });
        return {
            total: this.errorLog.length,
            byCode
        };
    }
}
ErrorReporter.errorLog = [];
ErrorReporter.maxLogSize = 100;
// Error boundary for async operations
async function safeAsync(operation, fallback, onError) {
    try {
        return await operation();
    }
    catch (error) {
        const credenceError = error instanceof CredenceError
            ? error
            : new CredenceError(error instanceof Error ? error.message : 'Unknown error', ERROR_CODES.UNKNOWN_ERROR);
        ErrorReporter.logError(credenceError);
        if (onError) {
            onError(credenceError);
        }
        return fallback;
    }
}

/**
 * Community-First Verification System
 *
 * This module implements the revolutionary community-based identity verification
 * that verifies individuals through existing community trust networks rather
 * than relying on government IDs or formal documentation.
 */
class CommunityVerificationService {
    constructor(baseUrl, authHeaders) {
        this.baseUrl = baseUrl;
        this.authHeaders = authHeaders;
    }
    /**
     * Register a new community with trust anchors
     */
    async registerCommunity(community) {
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
    async verifyTrustAnchor(trustAnchor) {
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
    async submitVerificationRequest(request) {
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
    async submitAttestation(attestation) {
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
    async verifyLivelihood(userId, livelihood) {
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
    async findNearbyCommunitiesAsync(latitude, longitude, radius = 10) {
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
    async getUserTrustLevel(userId) {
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
    async getAttestationRequests(userId) {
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
    async analyzeCommunityTrustNetwork(communityId) {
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

/**
 * Geospatial and Satellite Verification Service
 *
 * This module provides satellite imagery analysis and geospatial verification
 * for livelihood verification, land use analysis, and community mapping.
 */
class GeospatialVerificationService {
    constructor(baseUrl, authHeaders) {
        this.baseUrl = baseUrl;
        this.authHeaders = authHeaders;
    }
    /**
     * Analyze satellite imagery for livelihood verification
     */
    async analyzeSatelliteImagery(request) {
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
    async verifyFarmingActivity(userId, farmLocation, claimedCropType, farmingDuration) {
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
    async analyzeLocationConsistency(userId, claimedResidence, analysisMonths = 6) {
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
    async verifyMarketTraderActivity(userId, marketLocation, claimedTradingDays, tradingDuration) {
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
    async detectSettlementPatterns(centerLocation, radius = 5000) {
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
    async verifyBusinessLocation(userId, businessLocation, businessType, operatingHours, operatingDays) {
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
    async generateLocationChallenges(location, challengeType) {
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

class CredenceSDK {
    constructor(config) {
        this.validateConfig(config);
        // Set defaults and determine auth mode
        this.config = {
            apiKey: config.apiKey || '',
            clientToken: config.clientToken || '',
            baseUrl: config.baseUrl || this.getDefaultBaseUrl(config.sandbox),
            sandbox: config.sandbox || false,
            mock: config.mock || false,
            onRequest: config.onRequest || (() => { }),
            onResponse: config.onResponse || (() => { }),
            onError: config.onError || (() => { }),
            ai: config.ai || { enabled: false }
        };
        this.authMode = this.determineAuthMode();
        this.offlineQueue = new OfflineQueue();
        this.eventManager = new EventManager(this.config.baseUrl, this.getAuthHeaders());
        // Initialize AI service if enabled and API key provided
        if (this.config.ai.enabled && this.config.ai.groqApiKey) {
            this.aiService = new AIService({
                apiKey: this.config.ai.groqApiKey,
                model: this.config.ai.model || 'llama3-8b-8192'
            });
        }
        // Initialize community and geospatial services
        this.communityService = new CommunityVerificationService(this.config.baseUrl, this.getAuthHeaders());
        this.geospatialService = new GeospatialVerificationService(this.config.baseUrl, this.getAuthHeaders());
    }
    validateConfig(config) {
        if (!config.apiKey && !config.clientToken) {
            throw new CredenceError('Either apiKey or clientToken must be provided', 'INVALID_CONFIG');
        }
        if (config.apiKey && config.clientToken) {
            throw new CredenceError('Cannot provide both apiKey and clientToken', 'INVALID_CONFIG');
        }
    }
    getDefaultBaseUrl(sandbox) {
        return sandbox
            ? 'https://sandbox.api.credence.xyz/v1'
            : 'https://api.credence.xyz/v1';
    }
    determineAuthMode() {
        return this.config.apiKey ? 'server' : 'client';
    }
    getAuthHeaders() {
        if (this.authMode === 'server') {
            return { 'x-api-key': this.config.apiKey };
        }
        else {
            return { 'Authorization': `Bearer ${this.config.clientToken}` };
        }
    }
    async makeRequest(method, endpoint, payload, isFormData = false) {
        const url = `${this.config.baseUrl}${endpoint}`;
        const headers = {
            ...this.getAuthHeaders(),
            ...(isFormData ? {} : { 'Content-Type': 'application/json' })
        };
        let body;
        if (payload) {
            if (isFormData && payload instanceof FormData) {
                body = payload;
            }
            else if (!isFormData) {
                body = JSON.stringify(payload);
            }
        }
        const requestConfig = {
            url,
            method,
            headers
        };
        if (typeof body === 'string') {
            requestConfig.body = body;
        }
        // Call onRequest hook
        await this.config.onRequest(requestConfig);
        try {
            const fetchOptions = {
                method,
                headers
            };
            if (body !== undefined) {
                fetchOptions.body = body;
            }
            const response = await this.fetchWithRetry(url, fetchOptions);
            // Call onResponse hook
            await this.config.onResponse(response);
            if (!response.ok) {
                await this.handleErrorResponse(response);
            }
            const data = await response.json();
            return data;
        }
        catch (error) {
            const credenceError = error instanceof CredenceError
                ? error
                : new CredenceError(error instanceof Error ? error.message : 'Unknown error', 'REQUEST_FAILED');
            // Call onError hook
            await this.config.onError(credenceError);
            throw credenceError;
        }
    }
    async fetchWithRetry(url, options, maxRetries = 3) {
        let lastError;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                const response = await fetch(url, options);
                // Don't retry on client errors (4xx), only server errors (5xx) and rate limits (429)
                if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
                    return response;
                }
                if (attempt === maxRetries) {
                    return response;
                }
                // Exponential backoff: 1s, 2s, 4s
                const delay = Math.pow(2, attempt) * 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
            }
            catch (error) {
                lastError = error instanceof Error ? error : new Error('Unknown error');
                if (attempt === maxRetries) {
                    throw lastError;
                }
                // Exponential backoff for network errors too
                const delay = Math.pow(2, attempt) * 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        throw lastError;
    }
    async handleErrorResponse(response) {
        let errorData;
        try {
            errorData = await response.json();
        }
        catch {
            errorData = { message: response.statusText };
        }
        throw new CredenceError(errorData.message || 'Request failed', errorData.code || 'REQUEST_FAILED', errorData.details, response.status);
    }
    // Mock data generation for sandbox mode
    generateMockData(method, payload) {
        if (!this.config.mock)
            return payload;
        switch (method) {
            case 'initVerification':
                return {
                    id: 'mock-verification-' + Date.now(),
                    clientToken: 'mock-client-token-' + Math.random().toString(36).substr(2, 9),
                    status: 'pending',
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                    createdAt: new Date().toISOString()
                };
            case 'getTrustScore':
                return {
                    score: Math.floor(Math.random() * 100),
                    factors: [
                        { type: 'identity_verification', weight: 0.3, value: 0.8, description: 'Identity documents verified' },
                        { type: 'biometric_match', weight: 0.25, value: 0.9, description: 'Biometric verification passed' },
                        { type: 'device_trust', weight: 0.2, value: 0.7, description: 'Device appears trustworthy' }
                    ],
                    lastUpdated: new Date().toISOString(),
                    version: '1.0'
                };
            default:
                return { success: true, timestamp: new Date().toISOString() };
        }
    }
    // Public API methods
    /**
     * Initialize a new verification session (server mode only)
     */
    async initVerification(payload) {
        if (this.authMode !== 'server') {
            throw new CredenceError('initVerification requires server mode (apiKey)', 'INVALID_AUTH_MODE');
        }
        if (this.config.mock) {
            return this.generateMockData('initVerification');
        }
        return this.makeRequest('POST', '/verification/init', payload);
    }
    /**
     * Upload biometric data for verification
     */
    async uploadBiometric(id, file, type, deviceFingerprint, signedAttestation) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', type);
        if (deviceFingerprint) {
            formData.append('deviceFingerprint', JSON.stringify(deviceFingerprint));
        }
        if (signedAttestation) {
            formData.append('signedAttestation', signedAttestation);
        }
        if (this.config.mock) {
            return this.generateMockData('uploadBiometric');
        }
        return this.makeRequest('POST', `/verification/${id}/biometric`, formData, true);
    }
    /**
     * Upload device fingerprint data
     */
    async uploadDeviceFingerprint(id, payload) {
        if (this.config.mock) {
            return this.generateMockData('uploadDeviceFingerprint');
        }
        return this.makeRequest('POST', `/verification/${id}/device`, payload);
    }
    /**
     * Upload address verification document or data
     */
    async uploadAddress(id, payloadOrFile) {
        if (payloadOrFile.file) {
            const formData = new FormData();
            formData.append('file', payloadOrFile.file);
            formData.append('type', payloadOrFile.type);
            if (payloadOrFile.extractedData) {
                formData.append('extractedData', JSON.stringify(payloadOrFile.extractedData));
            }
            return this.makeRequest('POST', `/verification/${id}/address`, formData, true);
        }
        else {
            return this.makeRequest('POST', `/verification/${id}/address`, payloadOrFile);
        }
    }
    /**
     * Initialize micro-transaction verification
     */
    async initMicroTx(id, payload) {
        if (this.config.mock) {
            return {
                txId: 'mock-tx-' + Date.now(),
                toAddress: '0x742d35Cc6634C0532925a3b8D4C9db96DfbBfC88',
                amount: payload.amount || '1000000000000000', // 0.001 ETH in wei
                blockchain: payload.blockchain,
                expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() // 30 minutes
            };
        }
        return this.makeRequest('POST', `/verification/${id}/microtx/init`, payload);
    }
    /**
     * Check micro-transaction status
     */
    async checkMicroTx(id, txId) {
        if (this.config.mock) {
            return {
                txId,
                status: 'confirmed',
                transactionHash: '0x' + Math.random().toString(16).substr(2, 64),
                confirmations: 12,
                verifiedAt: new Date().toISOString()
            };
        }
        return this.makeRequest('GET', `/verification/${id}/microtx/${txId}`);
    }
    /**
     * Invite a referee for verification (server mode only)
     */
    async inviteReferee(id, payload) {
        if (this.authMode !== 'server') {
            throw new CredenceError('inviteReferee requires server mode (apiKey)', 'INVALID_AUTH_MODE');
        }
        if (this.config.mock) {
            return {
                success: true,
                inviteId: 'invite-' + Date.now()
            };
        }
        return this.makeRequest('POST', `/verification/${id}/referee`, payload);
    }
    /**
     * Get trust score for a verification
     */
    async getTrustScore(id) {
        if (this.config.mock) {
            return this.generateMockData('getTrustScore');
        }
        // If AI service is available, use it for enhanced trust scoring
        if (this.aiService) {
            try {
                // Get verification data first
                const verificationData = await this.getVerificationData(id);
                return await this.aiService.calculateTrustScore(id, verificationData);
            }
            catch (error) {
                console.warn('AI trust scoring failed, falling back to server:', error);
            }
        }
        return this.makeRequest('GET', `/verification/${id}/trust-score`);
    }
    /**
     * Sync offline attestations queue
     */
    async syncOffline(id, attestationsQueue) {
        const payload = { attestationsQueue };
        if (this.config.mock) {
            return {
                success: true,
                synced: attestationsQueue.length
            };
        }
        return this.makeRequest('POST', `/verification/${id}/sync`, payload);
    }
    /**
     * Get verification status
     */
    async getVerificationStatus(id) {
        if (this.config.mock) {
            return {
                id,
                status: 'in_progress',
                completedSteps: ['device_fingerprint', 'biometric'],
                requiredSteps: ['address_verification', 'micro_transaction'],
                trustScore: 75,
                createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
                updatedAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000).toISOString()
            };
        }
        return this.makeRequest('GET', `/verification/${id}`);
    }
    /**
     * Search verifications (server mode only)
     */
    async searchVerifications(queryParams) {
        if (this.authMode !== 'server') {
            throw new CredenceError('searchVerifications requires server mode (apiKey)', 'INVALID_AUTH_MODE');
        }
        const searchParams = new URLSearchParams();
        Object.entries(queryParams).forEach(([key, value]) => {
            if (value !== undefined) {
                searchParams.append(key, String(value));
            }
        });
        if (this.config.mock) {
            return {
                verifications: [
                    {
                        id: 'mock-verification-1',
                        status: 'completed',
                        completedSteps: ['device_fingerprint', 'biometric', 'address_verification'],
                        requiredSteps: ['device_fingerprint', 'biometric', 'address_verification'],
                        trustScore: 85,
                        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
                        updatedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString()
                    }
                ],
                total: 1,
                limit: queryParams.limit || 10,
                offset: queryParams.offset || 0
            };
        }
        const queryString = searchParams.toString();
        const endpoint = queryString ? `/verification/search?${queryString}` : '/verification/search';
        return this.makeRequest('GET', endpoint);
    }
    /**
     * Get AI insights for fraud detection (optional feature)
     */
    async getAIInsights(id) {
        if (this.config.mock) {
            return {
                riskScore: Math.floor(Math.random() * 100),
                fraudSignals: [
                    {
                        type: 'device_anomaly',
                        severity: 'low',
                        description: 'Device fingerprint shows minor inconsistencies',
                        evidence: { confidence: 0.3 }
                    }
                ],
                recommendations: ['Request additional verification documents'],
                confidence: 0.85
            };
        }
        // If AI service is available, use it for enhanced analysis
        if (this.aiService) {
            try {
                // Get verification data first
                const verificationData = await this.getVerificationData(id);
                return await this.aiService.analyzeFraudSignals(id, verificationData);
            }
            catch (error) {
                console.warn('AI analysis failed, falling back to server:', error);
            }
        }
        return this.makeRequest('GET', `/verification/${id}/insights`);
    }
    /**
     * Analyze behavioral patterns for anomaly detection
     */
    async analyzeBehavioralPatterns(id) {
        if (!this.aiService) {
            throw new CredenceError('AI service not enabled', 'AI_SERVICE_DISABLED');
        }
        const verificationData = await this.getVerificationData(id);
        return await this.aiService.analyzeBehavioralPatterns(verificationData);
    }
    // ==========================================
    // COMMUNITY-FIRST VERIFICATION METHODS
    // ==========================================
    /**
     * Register a new community with trust anchors
     */
    async registerCommunity(community) {
        return await this.communityService.registerCommunity(community);
    }
    /**
     * Verify and onboard a trust anchor (community leader)
     */
    async verifyTrustAnchor(trustAnchor) {
        return await this.communityService.verifyTrustAnchor(trustAnchor);
    }
    /**
     * Submit a community verification request for a user
     */
    async submitCommunityVerificationRequest(request) {
        return await this.communityService.submitVerificationRequest(request);
    }
    /**
     * Submit an attestation for a community member
     */
    async submitCommunityAttestation(attestation) {
        return await this.communityService.submitAttestation(attestation);
    }
    /**
     * Verify livelihood through satellite imagery and economic activity analysis
     */
    async verifyLivelihood(userId, livelihood) {
        return await this.communityService.verifyLivelihood(userId, livelihood);
    }
    /**
     * Find communities near a location
     */
    async findNearbyCommunitiesAsync(latitude, longitude, radius = 10) {
        return await this.communityService.findNearbyCommunitiesAsync(latitude, longitude, radius);
    }
    /**
     * Get user's current trust level and progress
     */
    async getUserTrustLevel(userId) {
        return await this.communityService.getUserTrustLevel(userId);
    }
    /**
     * Get attestation requests for a user
     */
    async getAttestationRequests(userId) {
        return await this.communityService.getAttestationRequests(userId);
    }
    /**
     * Analyze community trust network for fraud detection
     */
    async analyzeCommunityTrustNetwork(communityId) {
        return await this.communityService.analyzeCommunityTrustNetwork(communityId);
    }
    // ==========================================
    // GEOSPATIAL VERIFICATION METHODS
    // ==========================================
    /**
     * Analyze satellite imagery for livelihood verification
     */
    async analyzeSatelliteImagery(request) {
        return await this.geospatialService.analyzeSatelliteImagery(request);
    }
    /**
     * Verify farming activity through satellite imagery
     */
    async verifyFarmingActivity(userId, farmLocation, claimedCropType, farmingDuration) {
        return await this.geospatialService.verifyFarmingActivity(userId, farmLocation, claimedCropType, farmingDuration);
    }
    /**
     * Verify market trader activity through location analysis
     */
    async verifyMarketTraderActivity(userId, marketLocation, claimedTradingDays, tradingDuration) {
        return await this.geospatialService.verifyMarketTraderActivity(userId, marketLocation, claimedTradingDays, tradingDuration);
    }
    /**
     * Verify business location and activity
     */
    async verifyBusinessLocation(userId, businessLocation, businessType, operatingHours, operatingDays) {
        return await this.geospatialService.verifyBusinessLocation(userId, businessLocation, businessType, operatingHours, operatingDays);
    }
    /**
     * Generate location-based verification challenges
     */
    async generateLocationChallenges(location, challengeType) {
        return await this.geospatialService.generateLocationChallenges(location, challengeType);
    }
    /**
     * Get comprehensive verification data for AI analysis
     */
    async getVerificationData(id) {
        try {
            // Get verification status to understand what data is available
            const status = await this.getVerificationStatus(id);
            const verificationData = {};
            // Collect biometric data if available
            if (status.completedSteps.includes('biometric')) {
                verificationData.biometricData = {
                    faceMatch: true, // This would come from actual biometric analysis
                    livenessScore: 0.85,
                    qualityScore: 0.9
                };
            }
            // Collect device fingerprint if available
            if (status.completedSteps.includes('device_fingerprint')) {
                // In a real implementation, this would be stored and retrieved
                verificationData.deviceFingerprint = {
                    userAgent: 'mock-user-agent',
                    screenResolution: '1920x1080',
                    timezone: 'Africa/Lagos',
                    language: 'en-US',
                    platform: 'MacIntel',
                    hardwareConcurrency: 8
                };
            }
            // Collect address data if available
            if (status.completedSteps.includes('address')) {
                verificationData.addressData = {
                    verified: true,
                    confidence: 0.9,
                    source: 'utility_bill'
                };
            }
            // Collect bank data if available
            if (status.completedSteps.includes('microtx')) {
                verificationData.bankData = {
                    accountVerified: true,
                    transactionHistory: 50,
                    riskLevel: 'low'
                };
            }
            // Collect referee data if available
            if (status.completedSteps.includes('referee')) {
                verificationData.refereeData = {
                    confirmed: true,
                    relationship: 'colleague',
                    trustLevel: 0.8
                };
            }
            // Add behavioral data (this would be collected during the verification process)
            verificationData.behavioralData = {
                sessionDuration: 300, // 5 minutes
                clickPatterns: [100, 150, 200, 180],
                typingSpeed: 45, // WPM
                mouseMovements: 150
            };
            return verificationData;
        }
        catch (error) {
            console.warn('Failed to collect verification data for AI analysis:', error);
            return {};
        }
    }
    /**
     * Subscribe to real-time events
     */
    subscribe(eventType, callback) {
        this.eventManager.subscribe(eventType, callback);
    }
    /**
     * Unsubscribe from real-time events
     */
    unsubscribe(eventType, callback) {
        this.eventManager.unsubscribe(eventType, callback);
    }
    /**
     * Offline capture methods
     */
    async captureSelfie(data) {
        await this.offlineQueue.addAction('captureSelfie', '/offline/selfie', { data, timestamp: Date.now() });
    }
    async captureGPS(latitude, longitude) {
        await this.offlineQueue.addAction('captureGPS', '/offline/gps', {
            latitude,
            longitude,
            timestamp: Date.now()
        });
    }
    async captureDocs(file, type) {
        await this.offlineQueue.addAction('captureDocs', '/offline/docs', {
            file,
            type,
            timestamp: Date.now()
        });
    }
    /**
     * Sync offline data
     */
    async sync() {
        const queuedActions = await this.offlineQueue.getQueuedActions();
        if (queuedActions.length === 0) {
            return { success: true, synced: 0 };
        }
        // For now, we'll sync to a generic endpoint
        // In a real implementation, this would be more sophisticated
        try {
            const result = await this.makeRequest('POST', '/sync', { actions: queuedActions });
            if (result.success) {
                await this.offlineQueue.clearQueue();
            }
            return result;
        }
        catch (error) {
            // If sync fails, keep the queue intact
            throw error;
        }
    }
    /**
     * Get current configuration
     */
    getConfig() {
        return { ...this.config };
    }
    /**
     * Get current authentication mode
     */
    getAuthMode() {
        return this.authMode;
    }
    /**
     * Check if SDK is in sandbox mode
     */
    isSandbox() {
        return this.config.sandbox;
    }
    /**
     * Check if SDK is in mock mode
     */
    isMock() {
        return this.config.mock;
    }
}

// Main SDK export

exports.AIService = AIService;
exports.CommunityVerificationService = CommunityVerificationService;
exports.CredenceError = CredenceError;
exports.CredenceSDK = CredenceSDK;
exports.DEFAULT_RETRY_OPTIONS = DEFAULT_RETRY_OPTIONS;
exports.ERROR_CODES = ERROR_CODES;
exports.ErrorFactory = ErrorFactory;
exports.ErrorReporter = ErrorReporter;
exports.EventManager = EventManager;
exports.GeospatialVerificationService = GeospatialVerificationService;
exports.OfflineQueue = OfflineQueue;
exports.RetryManager = RetryManager;
exports.default = CredenceSDK;
exports.safeAsync = safeAsync;
//# sourceMappingURL=index.js.map
