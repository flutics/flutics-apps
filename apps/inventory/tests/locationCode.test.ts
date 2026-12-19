import { describe, expect, it } from 'vitest';
import { locationCodeFromName } from '../src/utils/locationCode';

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