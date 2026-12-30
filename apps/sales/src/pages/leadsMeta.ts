import { localized } from '../flutics-ui';
import '../i18n';
// Lead row shape and labels for the Leads screen.
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'discarded';
export type Lead = {
  id: string;
  company: string;
  contact_role: string;
  source: string;
  status: LeadStatus;
  interest: string;
  est_value_minor: number;
  score: number;
  received_days_ago: number;
  next_step: string;
};

export const STATUS_LABEL: Record<LeadStatus, string> = localized({ new: 'New', contacted: 'In contact', qualified: 'Qualified', converted: 'Converted', discarded: 'Discarded' });
export const STATUS_TONE: Record<LeadStatus, 'info' | 'primary' | 'warning' | 'success' | 'neutral'> = { new: 'info', contacted: 'primary', qualified: 'warning', converted: 'success', discarded: 'neutral' };
