import { defineConfig } from 'vitest/config';

// Set here and not left to the shell: this is what points the tests at their own database.
process.env.NODE_ENV = 'test';

export default defineConfig({
  test: {
    globalSetup: './test/global-setup.js',
    // All test files share that database, so they run one after another.
    fileParallelism: false,
  },
});
