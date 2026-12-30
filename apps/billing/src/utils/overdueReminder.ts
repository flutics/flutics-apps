import { t } from '../i18n';
import { currentLocale } from '../flutics-ui';
import { todaySaoPaulo } from './labels';

export type ReminderInstallment = { due_date: string; status: string; seq?: number };

const dueDateOnly = (d: string) => d.slice(0, 10);

export function isInstallmentOverdue(inst: ReminderInstallment, today = todaySaoPaulo()): boolean {
  if (inst.status === 'void' || inst.status === 'paid') return false;
  if (inst.status === 'overdue') return true;
  return inst.status === 'open' && dueDateOnly(inst.due_date) < today;
}

export function firstOverdueInstallment(installments: ReminderInstallment[]): ReminderInstallment | null {
  const overdue = installments.filter((i) => isInstallmentOverdue(i));
  if (!overdue.length) return null;
  return overdue.sort((a, b) => dueDateOnly(a.due_date).localeCompare(dueDateOnly(b.due_date)))[0] ?? null;
}

export function daysOverdue(dueDate: string, today = todaySaoPaulo()): number {
  const due = dueDateOnly(dueDate);
  const a = new Date(`${today}T12:00:00Z`).getTime();
  const b = new Date(`${due}T12:00:00Z`).getTime();
  return Math.max(1, Math.floor((a - b) / 86_400_000));
}

const MS_24H = 24 * 60 * 60 * 1000;

export function reminderWithin24h(lastRemindedAt: string | null | undefined, now = Date.now()): boolean {
  if (!lastRemindedAt) return false;
  const t = new Date(lastRemindedAt).getTime();
  return Number.isFinite(t) && now - t < MS_24H;
}

export type CanRemindInput = {
  status: string;
  clientEmail: string | null | undefined;
  lastRemindedAt: string | null | undefined;
  installments: ReminderInstallment[];
  hasPositiveBalance: boolean;
  now?: number;
};

export type CanRemindResult = { ok: true } | { ok: false; reason: string };

export function canRemind(input: CanRemindInput): CanRemindResult {
  const { status, clientEmail, lastRemindedAt, installments, hasPositiveBalance, now = Date.now() } = input;
  if (!['issued', 'partial'].includes(status) || !hasPositiveBalance) {
    return { ok: false, reason: '' };
  }
  const email = clientEmail?.trim();
  if (!email) return { ok: false, reason: t('Customer without registered email') };
  if (reminderWithin24h(lastRemindedAt, now)) {
    return { ok: false, reason: t('Reminder already sent in the last 24 hours') };
  }
  if (!firstOverdueInstallment(installments)) return { ok: false, reason: '' };
  return { ok: true };
}

export function formatDueDatePtBr(dueDate: string): string {
  const d = dueDateOnly(dueDate);
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

/** DD/MM/AAAA of a timestamp in São Paulo time. */
export function formatReminderDate(ts: string): string {
  return new Date(ts).toLocaleDateString(currentLocale(), { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' });
}
