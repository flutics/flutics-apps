const TZ = 'America/Sao_Paulo';

function span(ms: number): string {
  const min = Math.floor(Math.abs(ms) / 60000);
  if (min < 1) return 'menos de 1 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  if (h < 24) return h < 3 && rest ? `${h} h ${rest} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 dia' : `${d} dias`;
}

/** "há 2 dias" / "em 3 h" relative to now. */
export function relTime(iso: string, now = new Date()): string {
  const diff = new Date(iso).getTime() - now.getTime();
  return diff >= 0 ? `em ${span(diff)}` : `há ${span(diff)}`;
}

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
