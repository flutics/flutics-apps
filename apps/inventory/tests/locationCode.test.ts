import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { locationCodeFromName } from '../src/utils/locationCode';

const manifest = fs.readFileSync(path.join(import.meta.dirname, '../flutics.yaml'), 'utf8');

describe('locationCodeFromName', () => {
  it('builds an uppercase slug capped at 24 characters', () => {
    expect(locationCodeFromName('Depósito Central')).toBe('DEPOSITO-CENTRAL');
    expect(locationCodeFromName('  açougue & frios  ')).toBe('ACOUGUE-FRIOS');
    expect(locationCodeFromName('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')).toBe('ABCDEFGHIJKLMNOPQRSTUVWX');
  });

  it('falls back when the name has no alphanumerics', () => {
    expect(locationCodeFromName('   ')).toBe('LOCAL');
    expect(locationCodeFromName('@@@')).toBe('LOCAL');
  });
});

describe('inventory_upsert_location manifest', () => {
  it('revives soft-deleted rows and is concurrency-safe', () => {
    expect(manifest).toMatch(/inventory_upsert_location[\s\S]*pg_advisory_xact_lock\(hashtext\('\{schema\}\.inventory_location:' \|\| v_code\)\)/);
    expect(manifest).toMatch(/inventory_upsert_location[\s\S]*deleted_at = null/);
    expect(manifest).toMatch(/inventory_upsert_location[\s\S]*on conflict \(code\) where deleted_at is null do update/);
  });
});