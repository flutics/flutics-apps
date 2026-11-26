import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, '../../..');

export default defineConfig({
  root: path.join(here, 'harness'),
  plugins: [react()],
  resolve: {
    alias: {
      '@flutics/design/tokens': path.join(repoRoot, 'docs/design/tokens/index.ts'),
      '@flutics/ui': path.join(repoRoot, 'packages/ui/src/index.ts'),
      '@flutics/sdk': path.join(here, 'harness/mock-sdk.tsx'),
      react: path.join(repoRoot, 'node_modules/react'),
      'react-dom': path.join(repoRoot, 'node_modules/react-dom'),
    },
  },
  server: {
    port: 5199,
    strictPort: true,
    fs: { allow: [repoRoot] },
  },
});