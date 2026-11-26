import type { Tone } from '../flutics-ui';

export const CHANNEL_LABEL: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp' };

export const CONVERSATION_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: 'Aberta', tone: 'info' },
  pending: { label: 'Aguardando cliente', tone: 'neutral' },
  snoozed: { label: 'Adiada', tone: 'neutral' },
  closed: { label: 'Encerrada', tone: 'neutral' },
};

export const CHANNEL_STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Ativo', tone: 'success' },
  paused: { label: 'Pausado', tone: 'neutral' },
  error: { label: 'Erro de conexão', tone: 'danger' },
};

/** Sales lives in its own app; shell URL convention as in billing salesLinks. */
export const salesHref = (path: string) => `/sales#${path}`;
