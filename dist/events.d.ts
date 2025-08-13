import { EventType, EventCallback } from './types';
export declare class EventManager {
    private baseUrl;
    private authHeaders;
    private subscriptions;
    private websocket;
    private eventSource;
    private reconnectAttempts;
    private maxReconnectAttempts;
    private reconnectDelay;
    private isConnecting;
    private connectionType;
    constructor(baseUrl: string, authHeaders: Record<string, string>);
    subscribe(eventType: EventType, callback: EventCallback): void;
    unsubscribe(eventType: EventType, callback?: EventCallback): void;
    private getTotalSubscriptions;
    private connect;
    private tryWebSocket;
    private trySSE;
    private setupWebSocketHandlers;
    private setupSSEHandlers;
    private handleEvent;
    private scheduleReconnect;
    private isConnected;
    private disconnect;
    getConnectionStatus(): {
        connected: boolean;
        type: string | null;
        attempts: number;
    };
    forceReconnect(): void;
    destroy(): void;
}
//# sourceMappingURL=events.d.ts.map