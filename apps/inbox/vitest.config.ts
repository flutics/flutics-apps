import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root,
  resolve: { alias: { '@flutics/sdk': path.join(root, 'tests/sdk-stub.ts') } },
  test: { include: ['tests/**/*.test.ts'] },
});
