import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@flutics/sdk': path.join(__dirname, 'apps/inventory/tests/sdk-stub.ts'),
    },
  },
  test: {
    include: ['apps/inventory/tests/**/*.test.ts'],
  },
});