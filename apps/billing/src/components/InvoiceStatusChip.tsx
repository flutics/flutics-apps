import { Tag } from 'antd';
import { installmentStatusMeta, invoiceStatusMeta } from '../utils/labels';

export function InvoiceStatusChip({ status }: { status: string }) {
  const { label, color } = invoiceStatusMeta(status);
  return <Tag color={color === 'default' ? undefined : color}>{label}</Tag>;
}

export function InstallmentStatusChip({ status }: { status: string }) {
  const { label, color } = installmentStatusMeta(status);
  return <Tag color={color === 'default' ? undefined : color}>{label}</Tag>;
}