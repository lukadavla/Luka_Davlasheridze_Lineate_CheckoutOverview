import { defineConfig } from 'vitest/config';

// Set here and not left to the shell: this is what points the tests at their own database.
process.env.NODE_ENV = 'test';
// Many tests order from one address. The limit has a test of its own.
process.env.ORDER_RATE_LIMIT = '10000';

export default defineConfig({
  test: {
    globalSetup: './test/global-setup.js',
    // All test files share that database, so they run one after another.
    fileParallelism: false,
  },
});
