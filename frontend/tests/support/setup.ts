// Global setup for the unit tests: it runs before the first test of
// every file. Keep it minimal; extend it as the suite grows.

// React needs to know it is running inside a test to allow `act`.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export {};
