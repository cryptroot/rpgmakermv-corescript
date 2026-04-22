import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@core': resolve(__dirname, 'src/core'),
      '@managers': resolve(__dirname, 'src/managers'),
      '@objects': resolve(__dirname, 'src/objects'),
      '@scenes': resolve(__dirname, 'src/scenes'),
      '@sprites': resolve(__dirname, 'src/sprites'),
      '@windows': resolve(__dirname, 'src/windows'),
      '@types': resolve(__dirname, 'src/types'),
      '@utils': resolve(__dirname, 'src/utils'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/test-setup.ts'],
    },
    include: ['src/**/*.test.ts', 'src/**/*.spec.ts', 'tests/**/*.ts'],
  },
});
