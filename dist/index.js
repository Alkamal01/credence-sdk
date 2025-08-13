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
            onError: config.onError || (() => { })
        };
        this.authMode = this.determineAuthMode();
        this.offlineQueue = new OfflineQueue();
        this.eventManager = new EventManager(this.config.baseUrl, this.getAuthHeaders());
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
        return this.makeRequest('GET', `/verification/${id}/insights`);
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

// Main SDK export

exports.CredenceError = CredenceError;
exports.CredenceSDK = CredenceSDK;
exports.DEFAULT_RETRY_OPTIONS = DEFAULT_RETRY_OPTIONS;
exports.ERROR_CODES = ERROR_CODES;
exports.ErrorFactory = ErrorFactory;
exports.ErrorReporter = ErrorReporter;
exports.EventManager = EventManager;
exports.OfflineQueue = OfflineQueue;
exports.RetryManager = RetryManager;
exports.default = CredenceSDK;
exports.safeAsync = safeAsync;
//# sourceMappingURL=index.js.map
