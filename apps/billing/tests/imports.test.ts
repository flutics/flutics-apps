import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

// The cell's import map resolves exact names only; a subpath such as dayjs/locale/pt-br fails in the browser.
const TOOLCHAIN = ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'antd', '@ant-design/icons', 'dayjs', '@flutics/sdk', 'i18next', 'react-i18next'];

test('src imports only relative files and exact toolchain modules', () => {
  const src = path.join(__dirname, '../src');
  const bad = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((f) => /(?<!\.d)\.[jt]sx?$/.test(f))
    .flatMap((f) =>
      [...readFileSync(path.join(src, f), 'utf8').matchAll(/^(?:import\s+|(?:import|export)\b(?!\s+type\b)[^'";]*?\bfrom\s+)['"]([^'"]+)['"]/gm)]
        .map((m) => m[1])
        .filter((s) => !s.startsWith('.') && !TOOLCHAIN.includes(s))
        .map((s) => `${f}: ${s}`),
    );
  expect(bad).toEqual([]);
});
