import '../i18n';
import type { Tone } from '../flutics-ui';
import { localizedMeta } from '../flutics-ui';

export const CHANNEL_LABEL: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp' };

export const CONVERSATION_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  open: { label: 'Open', tone: 'info' },
  pending: { label: 'Waiting for customer', tone: 'neutral' },
  snoozed: { label: 'Snoozed', tone: 'neutral' },
  closed: { label: 'Closed', tone: 'neutral' },
});

export const CHANNEL_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'neutral' },
  error: { label: 'Connection error', tone: 'danger' },
});
