import { describe, expect, it } from 'vitest';

const REQUIRED_APPS = [
  'billing',
  'command-center',
  'import',
  'inbox',
  'inventory',
  'production',
  'roadmap',
  'sales',
  'shipping',
] as const;

const sources = import.meta.glob<string>(
  [
    './*/src/**/*.ts',
    './*/src/**/*.tsx',
    '!./*/src/**/*.test.ts',
    '!./*/src/**/*.test.tsx',
    '!./legal/**',
    '!./marketing/**',
    '!./people/**',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

function appSlugFromPath(file: string): string | null {
  const m = /^\.\/([^/]+)\/src\//.exec(file);
  return m ? m[1] : null;
}

describe('shipped app bundle sources', () => {
  it('scans every non-frozen app with at least one source file', () => {
    const seen = new Set<string>();
    for (const file of Object.keys(sources)) {
      const slug = appSlugFromPath(file);
      if (slug) seen.add(slug);
    }
    expect([...seen].sort()).toEqual([...REQUIRED_APPS].sort());
  });

  it('does not use import.meta (Vite-only; esbuild publish breaks)', () => {
    const offenders = Object.entries(sources)
      .filter(([, text]) => /\bimport\.meta\b/.test(text ?? ''))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});