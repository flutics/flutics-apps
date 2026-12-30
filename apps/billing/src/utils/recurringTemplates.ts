import { localized } from '../flutics-ui';
import '../i18n';
import dayjs from 'dayjs';
import { lineTotalMinor } from '../domain/aging';

export type TemplateFrequency = 'monthly' | 'quarterly' | 'yearly';
export type TemplateStatus = 'active' | 'paused';

export type TemplateLine = {
  description?: string;
  product_code?: string;
  qty?: number;
  uom?: string;
  unit_price_minor?: number;
};

export type BillTemplateRow = {
  id: string;
  supplier: string;
  document: string | null;
  category: string | null;
  amount_minor: number;
  frequency: TemplateFrequency;
  next_due_date: string;
  end_date: string | null;
  status: TemplateStatus;
  notes: string | null;
  last_generated_at: string | null;
  generated_count: number;
};

const FREQUENCY_LABELS: Record<TemplateFrequency, string> = localized({
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Annual',
});

const STATUS_LABELS: Record<TemplateStatus, string> = localized({
  active: 'Enabled',
  paused: 'Paused',
});

export function frequencyLabel(freq: string): string {
  return FREQUENCY_LABELS[freq as TemplateFrequency] ?? freq;
}

export function templateStatusLabel(status: string): string {
  return STATUS_LABELS[status as TemplateStatus] ?? status;
}

export function parseTemplateLines(raw: unknown): TemplateLine[] {
  if (Array.isArray(raw)) return raw as TemplateLine[];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as TemplateLine[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function templateTotalMinor(lines: TemplateLine[]): number {
  return lines.reduce((s, line) => s + lineTotalMinor(Number(line.qty ?? 0), Number(line.unit_price_minor ?? 0)), 0);
}

/** YYYY-MM-DD for compare with next_run / next_due_date from the API. */
export function templateRunKey(d: string | Date): string {
  return String(d).slice(0, 10);
}

export function isTemplateDue(nextRun: string, today = new Date()): boolean {
  return templateRunKey(nextRun) <= dayjs(today).format('YYYY-MM-DD');
}

export function isPastTemplateEnd(endDate: string | null | undefined, nextDate: string): boolean {
  if (!endDate) return false;
  return templateRunKey(nextDate) > templateRunKey(endDate);
}
