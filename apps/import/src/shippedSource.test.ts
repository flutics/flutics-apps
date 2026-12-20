import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.test.ts', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('import app bundle sources', () => {
  it('does not use import.meta (Vite-only; esbuild publish breaks)', () => {
    const offenders = Object.keys(sources).filter((file) => /\bimport\.meta\b/.test(sources[file] ?? ''));
    expect(offenders).toEqual([]);
  });
});