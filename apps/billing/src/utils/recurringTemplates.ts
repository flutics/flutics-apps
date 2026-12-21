import dayjs from 'dayjs';
import { lineTotalMinor } from '../domain/aging';

export type TemplateFrequency = 'monthly' | 'quarterly' | 'yearly';

export type TemplateLine = {
  description?: string;
  product_code?: string;
  qty?: number;
  uom?: string;
  unit_price_minor?: number;
};

const FREQUENCY_LABELS: Record<TemplateFrequency, string> = {
  monthly: 'Mensal',
  quarterly: 'Trimestral',
  yearly: 'Anual',
};

export function frequencyLabel(freq: string): string {
  return FREQUENCY_LABELS[freq as TemplateFrequency] ?? freq;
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

/** YYYY-MM-DD for compare with next_run from the API. */
export function templateRunKey(d: string | Date): string {
  return String(d).slice(0, 10);
}

export function isTemplateDue(nextRun: string, today = new Date()): boolean {
  return templateRunKey(nextRun) <= dayjs(today).format('YYYY-MM-DD');
}