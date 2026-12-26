import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from './fake-api.js';

// A busy machine must not fail a test, so findBy and waitFor may wait longer than one second.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no layout, so there is nothing to scroll.
window.scrollTo = vi.fn();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => server.close());
