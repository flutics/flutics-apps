// Local-only preview harness for department apps: `APP=marketing npm run preview:app`. Never talks to Flutics servers.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, '../..');
const app = process.env.APP ?? 'marketing';

export default defineConfig({
  root: path.join(here, 'harness'),
  plugins: [react()],
  define: { __APP__: JSON.stringify(app) },
  resolve: {
    alias: {
      '@app': path.join(repo, 'apps', app, 'src/main'),
      '@flutics/design/tokens': path.join(repo, 'docs/design/tokens/index.ts'),
      '@flutics/sdk': path.join(here, 'harness/mock-sdk.tsx'),
      react: path.join(repo, 'node_modules/react'),
      'react-dom': path.join(repo, 'node_modules/react-dom'),
    },
  },
  server: { port: 5210, strictPort: true, fs: { allow: [repo] } },
});
