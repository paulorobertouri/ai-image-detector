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
    pool: 'forks',
    maxWorkers: 4,
    globals: true,
    setupFiles: './frontend/tests/setupTests.ts',
    include: ['frontend/tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json', 'html'],
      include: ['frontend/src/**/*.{ts,tsx}'],
      exclude: [
        'frontend/src/main.tsx',
        'frontend/src/vite-env.d.ts',
        'frontend/src/**/*.d.ts',
        'frontend/src/**/types.ts',
      ],
      thresholds: {
        statements: 75,
        branches: 65,
        functions: 70,
        lines: 75,
      },
    },
  },
});
