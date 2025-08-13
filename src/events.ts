import { EventType, EventCallback, CredenceEvent } from './types';

export class EventManager {
  private baseUrl: string;
  private authHeaders: Record<string, string>;
  private subscriptions: Map<EventType, EventCallback[]> = new Map();
  private websocket: WebSocket | null = null;
  private eventSource: EventSource | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private isConnecting = false;
  private connectionType: 'websocket' | 'sse' | null = null;

  constructor(baseUrl: string, authHeaders: Record<string, string>) {
    this.baseUrl = baseUrl;
    this.authHeaders = authHeaders;
  }

  subscribe(eventType: EventType, callback: EventCallback): void {
    if (!this.subscriptions.has(eventType)) {
      this.subscriptions.set(eventType, []);
    }
    
    const callbacks = this.subscriptions.get(eventType)!;
    callbacks.push(callback);

    // Start connection if this is the first subscription
    if (this.getTotalSubscriptions() === 1) {
      this.connect();
    }
  }

  unsubscribe(eventType: EventType, callback?: EventCallback): void {
    const callbacks = this.subscriptions.get(eventType);
    if (!callbacks) return;

    if (callback) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    } else {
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

  private getTotalSubscriptions(): number {
    let total = 0;
    for (const callbacks of this.subscriptions.values()) {
      total += callbacks.length;
    }
    return total;
  }

  private async connect(): Promise<void> {
    if (this.isConnecting || this.isConnected()) {
      return;
    }

    this.isConnecting = true;

    try {
      // Try WebSocket first, fall back to SSE
      if (await this.tryWebSocket()) {
        this.connectionType = 'websocket';
      } else if (await this.trySSE()) {
        this.connectionType = 'sse';
      } else {
        throw new Error('Neither WebSocket nor SSE connection could be established');
      }

      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
    } catch (error) {
      console.error('Failed to establish event connection:', error);
      this.scheduleReconnect();
    } finally {
      this.isConnecting = false;
    }
  }

  private async tryWebSocket(): Promise<boolean> {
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

      } catch (error) {
        resolve(false);
      }
    });
  }

  private async trySSE(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        // Create URL with auth headers as query params for SSE
        const sseUrl = new URL(this.baseUrl + '/events/stream');
        
        // Add auth headers as query parameters since SSE doesn't support custom headers
        if (this.authHeaders['x-api-key']) {
          sseUrl.searchParams.set('apiKey', this.authHeaders['x-api-key']);
        } else if (this.authHeaders['Authorization']) {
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

      } catch (error) {
        resolve(false);
      }
    });
  }

  private setupWebSocketHandlers(): void {
    if (!this.websocket) return;

    this.websocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleEvent(data);
      } catch (error) {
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

  private setupSSEHandlers(): void {
    if (!this.eventSource) return;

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
      } catch (error) {
        console.error('Failed to parse SSE message:', error);
      }
    };

    this.eventSource.onerror = () => {
      this.eventSource = null;
      this.scheduleReconnect();
    };
  }

  private handleEvent(event: CredenceEvent): void {
    const callbacks = this.subscriptions.get(event.type);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          console.error('Error in event callback:', error);
        }
      });
    }
  }

  private scheduleReconnect(): void {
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

  private isConnected(): boolean {
    return (this.websocket?.readyState === WebSocket.OPEN) || 
           (this.eventSource?.readyState === EventSource.OPEN);
  }

  private disconnect(): void {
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
  getConnectionStatus(): { connected: boolean; type: string | null; attempts: number } {
    return {
      connected: this.isConnected(),
      type: this.connectionType,
      attempts: this.reconnectAttempts
    };
  }

  forceReconnect(): void {
    this.disconnect();
    if (this.getTotalSubscriptions() > 0) {
      this.connect();
    }
  }

  // Cleanup method
  destroy(): void {
    this.subscriptions.clear();
    this.disconnect();
  }
}
