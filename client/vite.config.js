import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const { PORT = '3000' } = loadEnv(mode, '..', 'PORT');

  return {
    plugins: [react()],
    server: {
      // The browser talks to one address only, as in production, so cookies work and CORS is not needed.
      proxy: { '/api': `http://localhost:${PORT}` },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './test/setup.js',
      // Typing a whole form takes a while on a busy machine.
      testTimeout: 30_000,
    },
  };
});
