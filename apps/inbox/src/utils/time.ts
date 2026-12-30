import type { Tone } from '../flutics-ui';
import { t } from '../i18n';
import { currentLocale } from '../flutics-ui';

const TZ = 'America/Sao_Paulo';

function span(ms: number): string {
  const min = Math.floor(Math.abs(ms) / 60000);
  if (min < 1) return t('less than 1 min');
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  if (h < 24) return h < 3 && rest ? `${h} h ${rest} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? t('1 day') : t('{{n}} days', { n: d });
}

/** "há 45 min" / "em 2 h" relative to now. */
export function relTime(iso: string, now = new Date()): string {
  const diff = new Date(iso).getTime() - now.getTime();
  return diff >= 0 ? t('in {{span}}', { span: span(diff) }) : t('{{span}} ago', { span: span(diff) });
}

/** 14:58 today, otherwise 25/11 17:48 (São Paulo time). */
export function clockTime(iso: string, now = new Date()): string {
  const locale = currentLocale();
  const d = new Date(iso);
  const sameDay = d.toLocaleDateString(locale, { timeZone: TZ }) === now.toLocaleDateString(locale, { timeZone: TZ });
  const time = d.toLocaleTimeString(locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  return sameDay ? time : `${d.toLocaleDateString(locale, { timeZone: TZ, day: '2-digit', month: '2-digit' })} ${time}`;
}

type SlaFields = { first_unanswered_at: string | null; sla_due_at: string | null; sla_state: 'ok' | 'warning' | 'breached' };

/** First-response SLA badge; null once the customer has been answered. */
export function slaBadge(c: SlaFields, now = new Date()): { label: string; tone: Tone } | null {
  if (!c.first_unanswered_at || !c.sla_due_at) return null;
  if (c.sla_state === 'breached') return { label: t('SLA breached {{time}}', { time: relTime(c.sla_due_at, now) }), tone: 'danger' };
  if (c.sla_state === 'warning') return { label: t('SLA due {{time}}', { time: relTime(c.sla_due_at, now) }), tone: 'warning' };
  return { label: t('On time'), tone: 'success' };
}

type WindowFields = { kind: 'dm' | 'comment_thread'; reply_window_ends_at: string | null };

/** Meta 24 h messaging window for DMs; comment threads reply in public and have no window. */
export function replyWindow(c: WindowFields, now = new Date()): { label: string; tone: Tone; open: boolean } | null {
  if (c.kind !== 'dm' || !c.reply_window_ends_at) return null;
  const left = new Date(c.reply_window_ends_at).getTime() - now.getTime();
  if (left <= 0) return { label: t('24 h window closed. Free-form replies will not be delivered.'), tone: 'danger', open: false };
  return { label: t('24 h window closes {{time}}', { time: relTime(c.reply_window_ends_at, now) }), tone: left < 4 * 3600000 ? 'warning' : 'neutral', open: true };
}
