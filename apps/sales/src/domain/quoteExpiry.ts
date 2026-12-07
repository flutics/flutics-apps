const TZ = 'America/Sao_Paulo';
export const todayIso = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: TZ });

/** Whole days since the validity date (negative = still valid). */
export function daysExpired(validUntil: string, now = new Date()): number {
  return Math.round((Date.parse(todayIso(now)) - Date.parse(validUntil)) / 86_400_000);
}
