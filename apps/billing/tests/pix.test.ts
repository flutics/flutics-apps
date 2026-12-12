import { describe, expect, it } from 'vitest';
import { buildPixPayload, crc16 } from '../src/utils/pix';

describe('crc16', () => {
  it('matches the CCITT-FALSE check value', () => {
    expect(crc16('123456789')).toBe(0x29b1);
  });
});

describe('buildPixPayload', () => {
  const code = buildPixPayload({
    key: 'financeiro@lumina.test',
    merchantName: 'Lumina Bronze Iluminação Ltda',
    merchantCity: 'São Paulo',
    amountMinor: 28900,
    txid: 'NF-25/0001',
  })!;

  it('returns null without a key', () => {
    expect(buildPixPayload({ key: '  ' })).toBeNull();
  });

  it('carries the key, amount, merchant and sanitised txid', () => {
    expect(code).toContain('br.gov.bcb.pix');
    expect(code).toContain('financeiro@lumina.test');
    expect(code).toContain('5406289.00');
    expect(code).toContain('Lumina Bronze Iluminacao');
    expect(code).toContain('Sao Paulo');
    expect(code).toContain('NF250001');
    expect(code).toMatch(/6304[0-9A-F]{4}$/);
  });

  it('ends with the CRC of everything before it', () => {
    const body = code.slice(0, -4);
    expect(code.slice(-4)).toBe(crc16(body).toString(16).toUpperCase().padStart(4, '0'));
  });

  it('omits the amount when none is given', () => {
    expect(buildPixPayload({ key: 'abc' })).not.toContain('5405');
  });

  it('refuses a key that cannot fit an EMV field', () => {
    expect(buildPixPayload({ key: 'x'.repeat(78) })).toBeNull();
    expect(buildPixPayload({ key: 'chave-com-acento-ção' })).toBeNull();
  });
});
