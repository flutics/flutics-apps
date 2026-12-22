import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@flutics/sdk': path.join(__dirname, 'apps/inventory/tests/sdk-stub.ts'),
      '@flutics/ui': path.join(__dirname, 'packages/ui/src/index.ts'),
      '@flutics/design/tokens': path.join(__dirname, 'docs/design/tokens/index.ts'),
    },
  },
  test: {
    include: ['packages/ui/tests/**/*.test.tsx', 'apps/*.test.ts', 'apps/import/src/**/*.test.ts', 'apps/inventory/tests/**/*.test.{ts,tsx}', 'apps/legal/src/**/*.test.ts', 'apps/marketing/src/**/*.test.ts', 'apps/people/src/**/*.test.ts', 'apps/production/src/**/*.test.ts', 'apps/production/tests/**/*.test.{ts,tsx}', 'apps/shipping/src/**/*.test.ts', 'apps/shipping/tests/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
  },
});