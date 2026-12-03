import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The host only provides bare `antd`; a runtime `antd/...` import stops the whole app from loading. */
describe('embedded apps', () => {
  const files = fs.readdirSync(apps).flatMap((app) => {
    const src = path.join(apps, app, 'src');
    if (!fs.existsSync(src)) return [];
    return fs.readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => path.join(src, f));
  });

  it('never import an antd subpath at runtime', () => {
    expect(files.length).toBeGreaterThan(50);
    const runtime = /^\s*(?:import|export)(?!\s+type\b)[^;]*?['"]antd\/|\b(?:import|require)\(\s*['"]antd\//m;
    const bad = files.filter((f) => runtime.test(fs.readFileSync(f, 'utf8')));
    expect(bad.map((f) => path.relative(apps, f))).toEqual([]);
  });
});
