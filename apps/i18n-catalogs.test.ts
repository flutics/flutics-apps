import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Loads a TS object catalog without executing imports (files are `const x = {...}; export default x`).
 */
function catalog(rel: string): Record<string, string> {
  const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
  const start = src.indexOf('{');
  const end = src.lastIndexOf('}');
  const obj = src.slice(start, end + 1).replace(/,\s*}/g, '}');
  return JSON.parse(obj) as Record<string, string>;
}
const catalogKeys = (rel: string) => Object.keys(catalog(rel)).sort();

const APPS = ['sales', 'billing', 'inventory', 'production', 'shipping', 'inbox', 'command-center', 'import'] as const;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return ['flutics-ui', 'locales'].includes(entry) ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry) && entry !== 'i18n.ts' && !entry.endsWith('.test.ts') && !entry.endsWith('.test.tsx') ? [full] : [];
  });
}

function literalTCalls(files: string[]): Set<string> {
  const keys = new Set<string>();
  const call = /(?<![\w.])t\(\s*(['"])((?:\\.|(?!\1).)*)\1/gs;
  for (const file of files) {
    for (const match of readFileSync(file, 'utf8').matchAll(call)) keys.add(match[2]!.replace(/\\'/g, "'").replace(/\\"/g, '"'));
  }
  return keys;
}

describe('Business Suite app catalogs', () => {
  for (const app of APPS) {
    it(`${app} en and pt-BR catalogs have the same keys and placeholders`, () => {
      const en = catalog(`./${app}/src/locales/en.ts`);
      const pt = catalog(`./${app}/src/locales/pt-BR.ts`);
      expect(Object.keys(en).length).toBeGreaterThan(0);
      expect(Object.keys(pt).sort()).toEqual(Object.keys(en).sort());
      const placeholders = (text: string) => [...text.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]).sort();
      for (const key of Object.keys(en)) expect(placeholders(pt[key]!), key).toEqual(placeholders(en[key]!));
    });
    it(`${app} catalog contains every literal t() key used by its source`, () => {
      const en = catalog(`./${app}/src/locales/en.ts`);
      const missing = [...literalTCalls(sourceFiles(new URL(`./${app}/src`, import.meta.url).pathname))].filter((key) => !(key in en));
      expect(missing).toEqual([]);
    });
    it(`${app} manifest has English source and pt-BR display labels`, () => {
      const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
      expect(yaml).toMatch(/^labels:\n  en:\n    name: ".+"\n    description: ".+"\n  pt-BR:\n    name: ".+"\n    description: ".+"/m);
    });
  }
});
