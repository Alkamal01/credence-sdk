// Global test setup
import 'jest-environment-jsdom';

// Mock fetch globally
global.fetch = jest.fn();

// Mock WebSocket
const MockWebSocket = jest.fn().mockImplementation(() => ({
  send: jest.fn(),
  close: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  readyState: 1, // OPEN
  CONNECTING: 0,
  OPEN: 1,
  CLOSING: 2,
  CLOSED: 3
}));

// Add static properties to the mock constructor
(MockWebSocket as any).CONNECTING = 0;
(MockWebSocket as any).OPEN = 1;
(MockWebSocket as any).CLOSING = 2;
(MockWebSocket as any).CLOSED = 3;
(MockWebSocket as any).prototype = {};

global.WebSocket = MockWebSocket as any;

// Mock EventSource
const MockEventSource = jest.fn().mockImplementation(() => ({
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  close: jest.fn(),
  readyState: 1, // OPEN
  CONNECTING: 0,
  OPEN: 1,
  CLOSED: 2
}));

// Add static properties to the mock constructor
(MockEventSource as any).CONNECTING = 0;
(MockEventSource as any).OPEN = 1;
(MockEventSource as any).CLOSED = 2;
(MockEventSource as any).prototype = {};

global.EventSource = MockEventSource as any;

// Mock IndexedDB
const mockIDBRequest = {
  result: null,
  error: null,
  onsuccess: null,
  onerror: null,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  readyState: 'done' as IDBRequestReadyState,
  source: null,
  transaction: null,
  dispatchEvent: jest.fn()
};

const mockIDBOpenDBRequest = {
  ...mockIDBRequest,
  onupgradeneeded: null,
  onblocked: null
};

global.indexedDB = {
  open: jest.fn(() => mockIDBOpenDBRequest),
  deleteDatabase: jest.fn(() => mockIDBRequest),
  databases: jest.fn(() => Promise.resolve([])),
  cmp: jest.fn()
} as any;

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn()
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true
});

// Reset all mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
  (fetch as jest.Mock).mockClear();
  localStorageMock.getItem.mockClear();
  localStorageMock.setItem.mockClear();
  localStorageMock.removeItem.mockClear();
});
