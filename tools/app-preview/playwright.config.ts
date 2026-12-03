import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: here,
  testMatch: 'preview.spec.ts',
  workers: 1,
  timeout: 60_000,
  webServer: {
    command: 'npx vite --config tools/app-preview/vite.config.ts --host 127.0.0.1',
    cwd: path.join(here, '../..'),
    url: 'http://127.0.0.1:5210/',
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
