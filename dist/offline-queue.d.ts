import { QueuedAction } from './types';
export declare class OfflineQueue {
    private storage;
    private queueKey;
    constructor();
    addAction(method: string, url: string, payload: unknown, maxRetries?: number): Promise<void>;
    getQueuedActions(): Promise<QueuedAction[]>;
    removeAction(actionId: string): Promise<void>;
    updateActionRetryCount(actionId: string): Promise<void>;
    clearQueue(): Promise<void>;
    getQueueSize(): Promise<number>;
    getOldestAction(): Promise<QueuedAction | null>;
    getActionsByMethod(method: string): Promise<QueuedAction[]>;
    cleanupExpiredActions(maxAge?: number): Promise<number>;
    private generateId;
    isOnline(): boolean;
    setupNetworkListeners(onOnline?: () => void, onOffline?: () => void): void;
}
//# sourceMappingURL=offline-queue.d.ts.map