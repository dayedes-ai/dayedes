import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.test.js'],
    hookTimeout: 120000,
    testTimeout: 60000,
    fileParallelism: false,
    pool: 'forks',
    setupFiles: ['./tests/setup.js'],
  },
});
