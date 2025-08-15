import { OfflineQueue } from '../src/offline-queue';

describe('OfflineQueue', () => {
  let queue: OfflineQueue;

  beforeEach(() => {
    queue = new OfflineQueue();
    // Clear localStorage before each test
    localStorage.clear();
  });

  describe('Basic Queue Operations', () => {
    it('should add action to queue', async () => {
      await queue.addAction('test-method', '/test-url', { data: 'test' });
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(1);
      expect(actions[0]).toMatchObject({
        method: 'test-method',
        url: '/test-url',
        payload: { data: 'test' },
        retryCount: 0,
        maxRetries: 3
      });
      expect(actions[0]?.id).toBeDefined();
      expect(actions[0]?.timestamp).toBeDefined();
    });

    it('should get empty queue initially', async () => {
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(0);
    });

    it('should add multiple actions to queue', async () => {
      await queue.addAction('method1', '/url1', { data: 'test1' });
      await queue.addAction('method2', '/url2', { data: 'test2' });
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(2);
    });

    it('should remove action from queue', async () => {
      await queue.addAction('test-method', '/test-url', { data: 'test' });
      
      let actions = await queue.getQueuedActions();
      const actionId = actions[0]!.id;
      
      await queue.removeAction(actionId);
      
      actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(0);
    });

    it('should clear entire queue', async () => {
      await queue.addAction('method1', '/url1', { data: 'test1' });
      await queue.addAction('method2', '/url2', { data: 'test2' });
      
      await queue.clearQueue();
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(0);
    });
  });

  describe('Queue Management', () => {
    it('should get queue size', async () => {
      expect(await queue.getQueueSize()).toBe(0);
      
      await queue.addAction('method1', '/url1', { data: 'test1' });
      expect(await queue.getQueueSize()).toBe(1);
      
      await queue.addAction('method2', '/url2', { data: 'test2' });
      expect(await queue.getQueueSize()).toBe(2);
    });

    it('should get oldest action', async () => {
      // Add actions with slight delay to ensure different timestamps
      await queue.addAction('method1', '/url1', { data: 'test1' });
      
      // Mock timestamp to be later
      const originalNow = Date.now;
      Date.now = jest.fn(() => originalNow() + 1000);
      
      await queue.addAction('method2', '/url2', { data: 'test2' });
      
      Date.now = originalNow;
      
      const oldest = await queue.getOldestAction();
      expect(oldest).not.toBeNull();
      expect(oldest!.method).toBe('method1');
    });

    it('should return null for oldest action when queue is empty', async () => {
      const oldest = await queue.getOldestAction();
      expect(oldest).toBeNull();
    });

    it('should get actions by method', async () => {
      await queue.addAction('method1', '/url1', { data: 'test1' });
      await queue.addAction('method2', '/url2', { data: 'test2' });
      await queue.addAction('method1', '/url3', { data: 'test3' });
      
      const method1Actions = await queue.getActionsByMethod('method1');
      expect(method1Actions).toHaveLength(2);
      expect(method1Actions.every(action => action.method === 'method1')).toBe(true);
      
      const method2Actions = await queue.getActionsByMethod('method2');
      expect(method2Actions).toHaveLength(1);
      expect(method2Actions[0]!.method).toBe('method2');
    });

    it('should update retry count', async () => {
      await queue.addAction('test-method', '/test-url', { data: 'test' });
      
      let actions = await queue.getQueuedActions();
      const actionId = actions[0]!.id;
      expect(actions[0]!.retryCount).toBe(0);
      
      await queue.updateActionRetryCount(actionId);
      
      actions = await queue.getQueuedActions();
      expect(actions[0]!.retryCount).toBe(1);
    });
  });

  describe('Queue Cleanup', () => {
    it('should cleanup expired actions', async () => {
      const originalNow = Date.now;
      const baseTime = 1000000000000; // Fixed timestamp
      
      // Add old action
      Date.now = jest.fn(() => baseTime);
      await queue.addAction('old-method', '/old-url', { data: 'old' });
      
      // Add recent action
      Date.now = jest.fn(() => baseTime + 1000); // 1 second later
      await queue.addAction('new-method', '/new-url', { data: 'new' });
      
      Date.now = originalNow;
      
      // Cleanup actions older than 500ms
      const removedCount = await queue.cleanupExpiredActions(500);
      
      expect(removedCount).toBe(1);
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(1);
      expect(actions[0]!.method).toBe('new-method');
    });

    it('should remove all actions when all are expired', async () => {
      const originalNow = Date.now;
      const baseTime = 1000000000000;
      
      Date.now = jest.fn(() => baseTime);
      await queue.addAction('method1', '/url1', { data: 'test1' });
      await queue.addAction('method2', '/url2', { data: 'test2' });
      
      Date.now = originalNow;
      
      const removedCount = await queue.cleanupExpiredActions(500);
      
      expect(removedCount).toBe(2);
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(0);
    });
  });

  describe('Network Status', () => {
    it('should detect online status', () => {
      // Mock navigator.onLine
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: true
      });
      
      expect(queue.isOnline()).toBe(true);
      
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: false
      });
      
      expect(queue.isOnline()).toBe(false);
    });

    it('should setup network listeners', () => {
      const onOnline = jest.fn();
      const onOffline = jest.fn();
      
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
      
      queue.setupNetworkListeners(onOnline, onOffline);
      
      expect(addEventListenerSpy).toHaveBeenCalledWith('online', onOnline);
      expect(addEventListenerSpy).toHaveBeenCalledWith('offline', onOffline);
      
      addEventListenerSpy.mockRestore();
    });
  });

  describe('Error Handling', () => {
    it('should handle corrupted queue data', async () => {
      // Manually set corrupted data in localStorage
      localStorage.setItem('credence-offline-queue', 'invalid-json');
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(0);
    });

    it('should handle missing queue data', async () => {
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(0);
    });

    it('should handle removal of non-existent action', async () => {
      await queue.addAction('test-method', '/test-url', { data: 'test' });
      
      // Try to remove non-existent action
      await expect(queue.removeAction('non-existent-id')).resolves.not.toThrow();
      
      const actions = await queue.getQueuedActions();
      expect(actions).toHaveLength(1); // Original action should still be there
    });

    it('should handle retry count update for non-existent action', async () => {
      await expect(queue.updateActionRetryCount('non-existent-id')).resolves.not.toThrow();
    });
  });

  describe('Custom Configuration', () => {
    it('should use custom maxRetries', async () => {
      await queue.addAction('test-method', '/test-url', { data: 'test' }, 5);
      
      const actions = await queue.getQueuedActions();
      expect(actions[0]!.maxRetries).toBe(5);
    });

    it('should use default maxRetries when not specified', async () => {
      await queue.addAction('test-method', '/test-url', { data: 'test' });
      
      const actions = await queue.getQueuedActions();
      expect(actions[0]!.maxRetries).toBe(3);
    });
  });
});
