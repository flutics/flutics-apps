const TZ = 'America/Sao_Paulo';

/** "25 de nov." (São Paulo); year added only when it differs from now. Bare YYYY-MM-DD dates are
 * anchored to midday São Paulo time so they never slip a day across the timezone. */
export function dateLabel(iso: string, now = new Date()): string {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00-03:00` : iso);
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}
