import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  timeout: 120_000,
  testDir: './tests',
  testMatch: ['screenshots.spec.ts', 'smoke.spec.ts', 'workflow.spec.ts', 'erpLoops.spec.ts', 'itemImport.spec.ts'],
  fullyParallel: false,
  workers: 1,
  use: { viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'npx vite --config tests/vite.harness.config.ts --host 127.0.0.1',
    cwd: root,
    url: 'http://127.0.0.1:5201/',
    timeout: 120_000,
    reuseExistingServer: false,
  },
});