import type { Tone } from '../flutics-ui';
import type { VotoTipo } from '../data/model';

export const VOTO_TIPO: Record<VotoTipo, { label: string; tone: Tone }> = {
  candidato: { label: 'Candidato', tone: 'success' },
  legenda: { label: 'Legenda', tone: 'info' },
  branco: { label: 'Branco', tone: 'neutral' },
  nulo: { label: 'Nulo', tone: 'danger' },
};
