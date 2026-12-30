/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as the BR Code payload requires. */
import { t } from '../i18n';
export function crc16(payload: string): number {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** EMV field: id + two-digit length + value. */
function emv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  if (value.length > 99) throw new Error(t('Pix field {{id}} too long.', { id }));
  return id + len + value;
}

const ASCII = (value: string | null | undefined) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export type PixInput = {
  key: string | null | undefined;
  merchantName?: string | null;
  merchantCity?: string | null;
  /** Amount in minor units (centavos). Omit for a key-only code. */
  amountMinor?: number | null;
  /** Static codes use ***; alphanumeric up to 25 else. */
  txid?: string | null;
};

/**
 * Static Pix BR Code ("copia e cola") generated from the company's key.
 * Returns null without a key; the printed amount only makes sense in BRL.
 */
export function buildPixPayload({ key, merchantName, merchantCity, amountMinor, txid }: PixInput): string | null {
  const pixKey = String(key ?? '').trim();
  // EMV lengths are bytes in two digits; Pix keys are ASCII and at most 77 bytes.
  if (!pixKey || pixKey.length > 77 || /[^\x20-\x7E]/.test(pixKey)) return null;
  const name = (ASCII(merchantName) || 'RECEBEDOR').slice(0, 25).trim();
  const city = (ASCII(merchantCity) || 'BRASIL').slice(0, 15).trim();
  const cleanTxid = (txid ?? '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const amount =
    amountMinor != null && Number.isFinite(amountMinor) && amountMinor > 0
      ? (Math.round(amountMinor) / 100).toFixed(2)
      : '';
  const payload = [
    emv('00', '01'),
    emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', pixKey)),
    emv('52', '0000'),
    emv('53', '986'),
    amount ? emv('54', amount) : '',
    emv('58', 'BR'),
    emv('59', name),
    emv('60', city),
    emv('62', emv('05', cleanTxid)),
    '6304',
  ].join('');
  return payload + crc16(payload).toString(16).toUpperCase().padStart(4, '0');
}
