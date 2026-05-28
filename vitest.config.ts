import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': `${import.meta.dirname}/frontend/src`,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './frontend/tests/setupTests.ts',
    include: ['frontend/tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['frontend/src/**/*'],
    },
  },
});
