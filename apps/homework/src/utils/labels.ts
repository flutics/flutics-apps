import type { Tone } from '../flutics-ui';
import type { AssignmentStatus, QuestionKind, SubmissionStatus } from '../data/model';

export const QUESTION_KIND: Record<QuestionKind, string> = {
  text: 'Resposta curta',
  long_text: 'Resposta longa',
  audio: 'Áudio',
  single_choice: 'Escolha única',
  multi_choice: 'Múltipla escolha',
};

export const ASSIGNMENT_STATUS: Record<AssignmentStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  published: { label: 'Publicada', tone: 'info' },
  closed: { label: 'Encerrada', tone: 'neutral' },
};

export const SUBMISSION_STATUS: Record<SubmissionStatus, { label: string; tone: Tone }> = {
  in_progress: { label: 'Em andamento', tone: 'warning' },
  submitted: { label: 'Entregue', tone: 'info' },
  graded: { label: 'Corrigida', tone: 'success' },
};

export const CHOICE_KINDS: QuestionKind[] = ['single_choice', 'multi_choice'];
