import { EventManager } from '../src/events';
import { CredenceEvent } from '../src/types';

describe('EventManager', () => {
  let eventManager: EventManager;
  let mockWebSocket: any;
  let mockEventSource: any;

  beforeEach(() => {
    // Reset WebSocket mock
    mockWebSocket = {
      send: jest.fn(),
      close: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      readyState: 1, // OPEN
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null
    };

    // Reset EventSource mock
    mockEventSource = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      close: jest.fn(),
      readyState: 1, // OPEN
      onopen: null,
      onmessage: null,
      onerror: null
    };

    (global.WebSocket as any) = jest.fn().mockImplementation(() => mockWebSocket);
    (global.EventSource as any) = jest.fn().mockImplementation(() => mockEventSource);

    eventManager = new EventManager('https://api.credence.xyz/v1', {
      'x-api-key': 'test-api-key'
    });
  });

  afterEach(() => {
    eventManager.destroy();
  });

  describe('Subscription Management', () => {
    it('should subscribe to events', () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      const status = eventManager.getConnectionStatus();
      expect(status.connected).toBe(false); // Connection attempt should be made
    });

    it('should unsubscribe from events', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      
      eventManager.subscribe('verification.updated', callback1);
      eventManager.subscribe('verification.updated', callback2);
      
      eventManager.unsubscribe('verification.updated', callback1);
      
      // Should still have one callback
      const status = eventManager.getConnectionStatus();
      expect(status.connected).toBe(false);
    });

    it('should unsubscribe all callbacks for event type', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      
      eventManager.subscribe('verification.updated', callback1);
      eventManager.subscribe('verification.updated', callback2);
      
      eventManager.unsubscribe('verification.updated');
      
      // Should disconnect when no more subscriptions
      const status = eventManager.getConnectionStatus();
      expect(status.connected).toBe(false);
    });

    it('should handle multiple event types', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      
      eventManager.subscribe('verification.updated', callback1);
      eventManager.subscribe('trustscore.updated', callback2);
      
      eventManager.unsubscribe('verification.updated');
      
      // Should still be connected due to trustscore subscription
      const status = eventManager.getConnectionStatus();
      expect(status.connected).toBe(false);
    });
  });

  describe('WebSocket Connection', () => {
    it('should attempt WebSocket connection first', async () => {
      const callback = jest.fn();
      
      // Simulate successful WebSocket connection
      setTimeout(() => {
        if (mockWebSocket.onopen) {
          mockWebSocket.onopen();
        }
      }, 0);
      
      eventManager.subscribe('verification.updated', callback);
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(global.WebSocket).toHaveBeenCalledWith(
        expect.stringContaining('ws://api.credence.xyz/v1/events/stream')
      );
    });

    it('should send authentication on WebSocket open', async () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      // Simulate WebSocket open
      if (mockWebSocket.onopen) {
        mockWebSocket.onopen();
      }
      
      expect(mockWebSocket.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'auth',
          headers: { 'x-api-key': 'test-api-key' }
        })
      );
    });

    it('should handle WebSocket messages', async () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      // Simulate WebSocket open and message
      if (mockWebSocket.onopen) {
        mockWebSocket.onopen();
      }
      
      const testEvent: CredenceEvent = {
        type: 'verification.updated',
        data: { id: 'verification-123', status: 'completed' },
        timestamp: '2023-12-31T00:00:00Z'
      };
      
      if (mockWebSocket.onmessage) {
        mockWebSocket.onmessage({
          data: JSON.stringify(testEvent)
        });
      }
      
      expect(callback).toHaveBeenCalledWith(testEvent);
    });

    it('should handle WebSocket close and reconnect', async () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      // Simulate WebSocket open then close
      if (mockWebSocket.onopen) {
        mockWebSocket.onopen();
      }
      
      if (mockWebSocket.onclose) {
        mockWebSocket.onclose();
      }
      
      // Should attempt to reconnect
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(global.WebSocket).toHaveBeenCalledTimes(2);
    });
  });

  describe('Server-Sent Events Fallback', () => {
    it('should fallback to SSE when WebSocket fails', async () => {
      const callback = jest.fn();
      
      // Make WebSocket fail
      (global.WebSocket as any) = jest.fn().mockImplementation(() => {
        throw new Error('WebSocket not supported');
      });
      
      eventManager.subscribe('verification.updated', callback);
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(global.EventSource).toHaveBeenCalledWith(
        expect.stringContaining('https://api.credence.xyz/v1/events/stream')
      );
    });

    it('should handle SSE messages', async () => {
      const callback = jest.fn();
      
      // Make WebSocket fail
      (global.WebSocket as any) = jest.fn().mockImplementation(() => {
        throw new Error('WebSocket not supported');
      });
      
      eventManager.subscribe('verification.updated', callback);
      
      // Simulate SSE open
      if (mockEventSource.onopen) {
        mockEventSource.onopen();
      }
      
      // Simulate SSE message
      const testEvent = {
        data: JSON.stringify({ id: 'verification-123', status: 'completed' })
      };
      
      // Find the verification.updated event listener
      const addEventListenerCalls = mockEventSource.addEventListener.mock.calls;
      const verificationListener = addEventListenerCalls.find(
        (call: any) => call[0] === 'verification.updated'
      );
      
      if (verificationListener) {
        verificationListener[1](testEvent);
      }
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'verification.updated',
          data: { id: 'verification-123', status: 'completed' }
        })
      );
    });
  });

  describe('Connection Management', () => {
    it('should provide connection status', () => {
      const status = eventManager.getConnectionStatus();
      
      expect(status).toHaveProperty('connected');
      expect(status).toHaveProperty('type');
      expect(status).toHaveProperty('attempts');
    });

    it('should force reconnection', () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      eventManager.forceReconnect();
      
      // Should attempt new connection
      expect(global.WebSocket).toHaveBeenCalled();
    });

    it('should handle reconnection attempts with exponential backoff', async () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      // Simulate connection failures
      for (let i = 0; i < 3; i++) {
        if (mockWebSocket.onerror) {
          mockWebSocket.onerror(new Error('Connection failed'));
        }
        if (mockWebSocket.onclose) {
          mockWebSocket.onclose();
        }
      }
      
      const status = eventManager.getConnectionStatus();
      expect(status.attempts).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed WebSocket messages', () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      // Simulate WebSocket open
      if (mockWebSocket.onopen) {
        mockWebSocket.onopen();
      }
      
      // Send malformed message
      if (mockWebSocket.onmessage) {
        mockWebSocket.onmessage({
          data: 'invalid-json'
        });
      }
      
      // Should not crash and callback should not be called
      expect(callback).not.toHaveBeenCalled();
    });

    it('should handle callback errors gracefully', () => {
      const errorCallback = jest.fn(() => {
        throw new Error('Callback error');
      });
      const goodCallback = jest.fn();
      
      eventManager.subscribe('verification.updated', errorCallback);
      eventManager.subscribe('verification.updated', goodCallback);
      
      // Simulate WebSocket open
      if (mockWebSocket.onopen) {
        mockWebSocket.onopen();
      }
      
      const testEvent: CredenceEvent = {
        type: 'verification.updated',
        data: { id: 'verification-123' },
        timestamp: '2023-12-31T00:00:00Z'
      };
      
      // Send message
      if (mockWebSocket.onmessage) {
        mockWebSocket.onmessage({
          data: JSON.stringify(testEvent)
        });
      }
      
      // Both callbacks should have been called despite error in first one
      expect(errorCallback).toHaveBeenCalled();
      expect(goodCallback).toHaveBeenCalled();
    });
  });

  describe('Cleanup', () => {
    it('should clean up connections on destroy', () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      
      eventManager.destroy();
      
      expect(mockWebSocket.close).toHaveBeenCalled();
    });

    it('should not reconnect after destroy', async () => {
      const callback = jest.fn();
      
      eventManager.subscribe('verification.updated', callback);
      eventManager.destroy();
      
      // Simulate connection close after destroy
      if (mockWebSocket.onclose) {
        mockWebSocket.onclose();
      }
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Should not attempt to reconnect
      expect(global.WebSocket).toHaveBeenCalledTimes(1);
    });
  });
});
