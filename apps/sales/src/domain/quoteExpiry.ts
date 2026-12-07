const TZ = 'America/Sao_Paulo';
export const todayIso = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: TZ });

/** A sent quote past its validity date is "expired"; the database keeps it as "sent". */
export function quoteStatus(status: string, validUntil: string | null | undefined, now = new Date()): string {
  return status === 'sent' && !!validUntil && validUntil < todayIso(now) ? 'expired' : status;
}

/** Whole days since the validity date (negative = still valid). */
export function daysExpired(validUntil: string, now = new Date()): number {
  return Math.round((Date.parse(todayIso(now)) - Date.parse(validUntil)) / 86_400_000);
}
