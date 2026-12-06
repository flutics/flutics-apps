import type { Tone } from '../flutics-ui';

export const CHANNEL_LABEL: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp' };

/** What Meta's send error codes mean to an agent; anything else shows the code. */
const SEND_ERRORS: Record<string, string> = {
  '131047': 'a janela de 24 h estava encerrada',
  '131026': 'o número não pode receber mensagens no WhatsApp',
  '131049': 'a Meta limitou mensagens a este contato',
  '130429': 'limite de envio da Meta atingido',
  '131056': 'limite de envio para este contato atingido',
  '190': 'reconecte o número do WhatsApp',
};
export const sendErrorLabel = (code?: string | null) => (code ? SEND_ERRORS[code] ?? `código ${code} da Meta` : 'motivo desconhecido');

export const SEND_STATE: Record<string, string> = { queued: 'na fila de envio', sent: 'enviada', delivered: 'entregue', read: 'lida', failed: 'não enviada', received: '', draft: '' };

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
