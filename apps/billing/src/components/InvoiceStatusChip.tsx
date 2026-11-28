import { Pill } from './ui';
import { installmentStatusMeta, invoiceStatusMeta } from '../utils/labels';

export function InvoiceStatusChip({ status }: { status: string }) {
  const { label, tone } = invoiceStatusMeta(status);
  return <Pill tone={tone}>{label}</Pill>;
}

export function InstallmentStatusChip({ status, dueDate }: { status: string; dueDate?: string }) {
  const { label, tone } = installmentStatusMeta(isOverdue(status, dueDate) ? 'overdue' : status);
  return <Pill tone={tone}>{label}</Pill>;
}

// The database never flips installments to `overdue`; the due date decides.
export const isOverdue = (status: string, dueDate?: string, today = new Date().toLocaleDateString('en-CA')) =>
  status === 'open' && !!dueDate && dueDate.slice(0, 10) < today;
