import { QueuedAction } from './types';

// Browser storage interface
interface BrowserStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// Node.js storage interface  
interface NodeStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// IndexedDB implementation for browsers
class IndexedDBStorage implements BrowserStorage {
  private dbName = 'credence-sdk';
  private storeName = 'offline-queue';
  private version = 1;

  private async getDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
    });
  }

  async getItem(key: string): Promise<string | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(key);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }

  async setItem(key: string, value: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.put(value, key);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async removeItem(key: string): Promise<void> {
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
class FileSystemStorage implements NodeStorage {
  private filePath: string;

  constructor() {
    // Dynamic import to avoid issues in browser environments
    const path = require('path');
    const os = require('os');
    this.filePath = path.join(os.tmpdir(), 'credence-sdk-queue.json');
  }

  async getItem(key: string): Promise<string | null> {
    try {
      const fs = require('fs').promises;
      const data = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(data);
      return parsed[key] || null;
    } catch (error) {
      // File doesn't exist or is invalid
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    const fs = require('fs').promises;
    let data: Record<string, string> = {};
    
    try {
      const existing = await fs.readFile(this.filePath, 'utf8');
      data = JSON.parse(existing);
    } catch {
      // File doesn't exist, start with empty object
    }
    
    data[key] = value;
    await fs.writeFile(this.filePath, JSON.stringify(data, null, 2));
  }

  async removeItem(key: string): Promise<void> {
    const fs = require('fs').promises;
    
    try {
      const existing = await fs.readFile(this.filePath, 'utf8');
      const data = JSON.parse(existing);
      delete data[key];
      await fs.writeFile(this.filePath, JSON.stringify(data, null, 2));
    } catch {
      // File doesn't exist, nothing to remove
    }
  }
}

export class OfflineQueue {
  private storage: BrowserStorage | NodeStorage;
  private queueKey = 'credence-offline-queue';

  constructor() {
    // Detect environment and use appropriate storage
    if (typeof window !== 'undefined' && window.indexedDB) {
      this.storage = new IndexedDBStorage();
    } else if (typeof require !== 'undefined') {
      this.storage = new FileSystemStorage();
    } else {
      // Fallback to localStorage for older browsers
      this.storage = {
        async getItem(key: string) {
          return localStorage.getItem(key);
        },
        async setItem(key: string, value: string) {
          localStorage.setItem(key, value);
        },
        async removeItem(key: string) {
          localStorage.removeItem(key);
        }
      };
    }
  }

  async addAction(method: string, url: string, payload: unknown, maxRetries: number = 3): Promise<void> {
    const action: QueuedAction = {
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

  async getQueuedActions(): Promise<QueuedAction[]> {
    const queueData = await this.storage.getItem(this.queueKey);
    if (!queueData) {
      return [];
    }

    try {
      return JSON.parse(queueData);
    } catch {
      return [];
    }
  }

  async removeAction(actionId: string): Promise<void> {
    const queue = await this.getQueuedActions();
    const filteredQueue = queue.filter(action => action.id !== actionId);
    
    if (filteredQueue.length === 0) {
      await this.storage.removeItem(this.queueKey);
    } else {
      await this.storage.setItem(this.queueKey, JSON.stringify(filteredQueue));
    }
  }

  async updateActionRetryCount(actionId: string): Promise<void> {
    const queue = await this.getQueuedActions();
    const action = queue.find(a => a.id === actionId);
    
    if (action) {
      action.retryCount++;
      await this.storage.setItem(this.queueKey, JSON.stringify(queue));
    }
  }

  async clearQueue(): Promise<void> {
    await this.storage.removeItem(this.queueKey);
  }

  async getQueueSize(): Promise<number> {
    const queue = await this.getQueuedActions();
    return queue.length;
  }

  async getOldestAction(): Promise<QueuedAction | null> {
    const queue = await this.getQueuedActions();
    if (queue.length === 0) {
      return null;
    }

    return queue.reduce((oldest, current) => 
      current.timestamp < oldest.timestamp ? current : oldest
    );
  }

  async getActionsByMethod(method: string): Promise<QueuedAction[]> {
    const queue = await this.getQueuedActions();
    return queue.filter(action => action.method === method);
  }

  async cleanupExpiredActions(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<number> {
    const queue = await this.getQueuedActions();
    const now = Date.now();
    const validActions = queue.filter(action => (now - action.timestamp) < maxAge);
    
    const removedCount = queue.length - validActions.length;
    
    if (removedCount > 0) {
      if (validActions.length === 0) {
        await this.storage.removeItem(this.queueKey);
      } else {
        await this.storage.setItem(this.queueKey, JSON.stringify(validActions));
      }
    }
    
    return removedCount;
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  // Utility method to check if we're online
  isOnline(): boolean {
    if (typeof navigator !== 'undefined' && 'onLine' in navigator) {
      return navigator.onLine;
    }
    // In Node.js, assume we're online unless explicitly checking network
    return true;
  }

  // Set up online/offline event listeners (browser only)
  setupNetworkListeners(onOnline?: () => void, onOffline?: () => void): void {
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
