/** Colégio Horizonte — fictional Tarefas (homework) demo data. Screenshots freeze the clock at NOW. */
import type {
  AnswerRow,
  AssignmentRow,
  ClassRow,
  EnrollmentRow,
  QuestionRow,
  StudentLinkRow,
  StudentRow,
  SubmissionRow,
} from '../../src/data/model';

export const NOW = '2026-11-26T15:00:00-03:00';

export const TEACHER = { id: 'u-helena', name: 'Helena Castro', email: 'helena@colegio-horizonte.example.com' };
/** The student surface is viewed as this enrolled student (opened from their link token). */
export const STUDENT_ID = 'st-4';
export const ASSIGNMENT_ID = 'a-1';
export const SUBMISSION_ID = 'sub-1';
export const CLASS_ID = 'c-1';

const email = (slug: string) => `${slug}@aluno.colegio-horizonte.example.com`;

const students: StudentRow[] = [
  { id: 'st-1', name: 'Ana Beatriz Sousa', email: email('ana.sousa'), owner_id: TEACHER.id },
  { id: 'st-2', name: 'Bruno Almeida', email: email('bruno.almeida'), owner_id: TEACHER.id },
  { id: 'st-3', name: 'Carla Nunes', email: email('carla.nunes'), owner_id: TEACHER.id },
  { id: 'st-4', name: 'Diego Ramos', email: email('diego.ramos'), owner_id: TEACHER.id },
  { id: 'st-5', name: 'Fernanda Lima', email: email('fernanda.lima'), owner_id: TEACHER.id },
  { id: 'st-6', name: 'Gustavo Reis', email: email('gustavo.reis'), owner_id: TEACHER.id },
  { id: 'st-7', name: 'Isabela Pires', email: email('isabela.pires'), owner_id: TEACHER.id },
  { id: 'st-8', name: 'João Pedro Matos', email: email('joao.matos'), owner_id: TEACHER.id },
  { id: 'st-9', name: 'Larissa Gomes', email: email('larissa.gomes'), owner_id: TEACHER.id },
  { id: 'st-10', name: 'Marcelo Dias', email: null, owner_id: TEACHER.id },
];
const studentName = (id: string) => students.find((s) => s.id === id)?.name ?? '—';

const enrollMap: Record<string, string[]> = {
  'c-1': ['st-1', 'st-2', 'st-3', 'st-4', 'st-5', 'st-6'],
  'c-2': ['st-5', 'st-6', 'st-7', 'st-8', 'st-9'],
  'c-3': ['st-7', 'st-8', 'st-9', 'st-10'],
};

const enrollments: EnrollmentRow[] = Object.entries(enrollMap).flatMap(([class_id, ids]) =>
  ids.map((student_id) => ({
    id: `en-${class_id}-${student_id}`,
    class_id,
    student_id,
    student_name: studentName(student_id),
    student_email: students.find((s) => s.id === student_id)?.email ?? null,
  })),
);

const classes: ClassRow[] = [
  { id: 'c-1', name: 'História — 9º ano A', section: '9º A', color: '#6D28D9', owner_id: TEACHER.id, student_count: 6, assignment_count: 4 },
  { id: 'c-2', name: 'História — 8º ano B', section: '8º B', color: '#2563EB', owner_id: TEACHER.id, student_count: 5, assignment_count: 1 },
  { id: 'c-3', name: 'Redação — 1ª série EM', section: '1ª EM', color: '#0e7c66', owner_id: TEACHER.id, student_count: 4, assignment_count: 0 },
];

const links: StudentLinkRow[] = [
  { id: 'lk-1', student_id: 'st-1', token_hash: 'h1', revoked_at: null, last_opened_at: '2026-11-26T12:02:00-03:00', student_name: studentName('st-1') },
  { id: 'lk-2', student_id: 'st-2', token_hash: 'h2', revoked_at: null, last_opened_at: '2026-11-26T13:41:00-03:00', student_name: studentName('st-2') },
  { id: 'lk-3', student_id: 'st-3', token_hash: 'h3', revoked_at: null, last_opened_at: '2026-11-26T09:05:00-03:00', student_name: studentName('st-3') },
  { id: 'lk-4', student_id: 'st-4', token_hash: 'h4', revoked_at: null, last_opened_at: '2026-11-26T14:31:00-03:00', student_name: studentName('st-4') },
  { id: 'lk-5', student_id: 'st-5', token_hash: 'h5', revoked_at: null, last_opened_at: '2026-11-25T20:10:00-03:00', student_name: studentName('st-5') },
  { id: 'lk-6', student_id: 'st-6', token_hash: 'h6', revoked_at: '2026-11-20T10:00:00-03:00', last_opened_at: null, student_name: studentName('st-6') },
];

const assignment = (
  id: string,
  class_id: string,
  title: string,
  status: AssignmentRow['status'],
  due_at: string | null,
  counts: Partial<AssignmentRow>,
  grades_released = false,
  instructions_md: string | null = null,
): AssignmentRow => ({
  id,
  class_id,
  title,
  instructions_md,
  due_at,
  status,
  grades_released,
  class_name: classes.find((c) => c.id === class_id)?.name ?? '—',
  question_count: 0,
  submission_count: 0,
  submitted_count: 0,
  graded_count: 0,
  total_points: 0,
  ...counts,
});

const assignments: AssignmentRow[] = [
  assignment('a-1', 'c-1', 'Revolução Industrial — questionário', 'published', '2026-11-27T23:59:00-03:00', { question_count: 5, submission_count: 6, submitted_count: 4, graded_count: 1, total_points: 10 }, false, 'Responda com suas palavras. A questão de áudio pede a leitura em voz alta do trecho destacado — você terá até 1 minuto.'),
  assignment('a-2', 'c-1', 'Leitura em voz alta — Capítulo 3', 'published', '2026-11-24T23:59:00-03:00', { question_count: 1, submission_count: 6, submitted_count: 5, graded_count: 2, total_points: 5 }, false, 'Grave a leitura dos três primeiros parágrafos do Capítulo 3, com atenção à pontuação.'),
  assignment('a-5', 'c-1', 'Feudalismo — revisão', 'closed', '2026-11-18T23:59:00-03:00', { question_count: 4, submission_count: 6, submitted_count: 6, graded_count: 6, total_points: 8 }, true),
  assignment('a-3', 'c-1', 'Primeira Guerra — linha do tempo', 'draft', null, { question_count: 3, submission_count: 0, submitted_count: 0, graded_count: 0, total_points: 6 }),
  assignment('a-4', 'c-2', 'Iluminismo — conceitos', 'published', '2026-11-30T23:59:00-03:00', { question_count: 4, submission_count: 3, submitted_count: 2, graded_count: 0, total_points: 8 }),
];

const opt = (id: string, label: string) => ({ id, label });
const questions: QuestionRow[] = [
  { id: 'q-1', assignment_id: 'a-1', position: 1, kind: 'single_choice', prompt_md: 'Em que país a Revolução Industrial teve início?', options: [opt('o1', 'Inglaterra'), opt('o2', 'França'), opt('o3', 'Alemanha'), opt('o4', 'Estados Unidos')], correct: ['o1'], points: 1, audio_time_limit_s: null, required: true },
  { id: 'q-2', assignment_id: 'a-1', position: 2, kind: 'multi_choice', prompt_md: 'Quais fatores favoreceram a industrialização inglesa?', options: [opt('o1', 'Reservas de carvão'), opt('o2', 'Colônias e mercado consumidor'), opt('o3', 'Mão de obra disponível'), opt('o4', 'Grandes reservas de petróleo')], correct: ['o1', 'o2', 'o3'], points: 2, audio_time_limit_s: null, required: true },
  { id: 'q-3', assignment_id: 'a-1', position: 3, kind: 'text', prompt_md: "Defina 'proletariado' em uma frase.", options: null, correct: null, points: 2, audio_time_limit_s: null, required: true },
  { id: 'q-4', assignment_id: 'a-1', position: 4, kind: 'long_text', prompt_md: 'Explique as mudanças no trabalho com a chegada das fábricas.', options: null, correct: null, points: 3, audio_time_limit_s: null, required: false },
  { id: 'q-5', assignment_id: 'a-1', position: 5, kind: 'audio', prompt_md: 'Leia em voz alta o trecho destacado sobre as condições de trabalho nas fábricas.', options: null, correct: null, points: 2, audio_time_limit_s: 60, required: false },
  { id: 'q-6', assignment_id: 'a-2', position: 1, kind: 'audio', prompt_md: 'Grave a leitura dos três primeiros parágrafos do Capítulo 3.', options: null, correct: null, points: 5, audio_time_limit_s: 120, required: true },
];

const sub = (
  id: string,
  assignment_id: string,
  student_id: string,
  status: SubmissionRow['status'],
  times: Partial<SubmissionRow>,
): SubmissionRow => ({
  id,
  assignment_id,
  student_id,
  status,
  started_at: null,
  submitted_at: null,
  graded_at: null,
  total_score: null,
  feedback: null,
  student_name: studentName(student_id),
  assignment_title: assignments.find((a) => a.id === assignment_id)?.title ?? '—',
  ...times,
});

const submissions: SubmissionRow[] = [
  sub('sub-1', 'a-1', 'st-2', 'submitted', { started_at: '2026-11-26T13:05:00-03:00', submitted_at: '2026-11-26T13:40:00-03:00' }),
  sub('sub-2', 'a-1', 'st-3', 'graded', { started_at: '2026-11-25T19:40:00-03:00', submitted_at: '2026-11-25T20:05:00-03:00', graded_at: '2026-11-26T09:10:00-03:00', total_score: 8, feedback: 'Boa leitura em voz alta. Reveja a definição de proletariado — faltou citar a venda da força de trabalho.' }),
  sub('sub-3', 'a-1', 'st-1', 'submitted', { started_at: '2026-11-26T11:40:00-03:00', submitted_at: '2026-11-26T12:05:00-03:00' }),
  sub('sub-4', 'a-1', 'st-4', 'in_progress', { started_at: '2026-11-26T14:30:00-03:00' }),
  sub('sub-5', 'a-1', 'st-5', 'submitted', { started_at: '2026-11-25T19:50:00-03:00', submitted_at: '2026-11-25T20:12:00-03:00' }),
  sub('sub-6', 'a-1', 'st-6', 'submitted', { started_at: '2026-11-26T08:20:00-03:00', submitted_at: '2026-11-26T08:45:00-03:00' }),
  sub('sub-7', 'a-2', 'st-2', 'submitted', { started_at: '2026-11-24T18:00:00-03:00', submitted_at: '2026-11-24T18:22:00-03:00' }),
  sub('sub-8', 'a-2', 'st-3', 'graded', { started_at: '2026-11-23T20:00:00-03:00', submitted_at: '2026-11-23T20:18:00-03:00', graded_at: '2026-11-25T10:00:00-03:00', total_score: 5, feedback: 'Leitura clara e no ritmo certo.' }),
];

const WAVE = [0.2, 0.5, 0.8, 0.6, 0.9, 0.4, 0.7, 1, 0.5, 0.3, 0.6, 0.85, 0.7, 0.55, 0.4, 0.75, 0.95, 0.6, 0.35, 0.5, 0.8, 0.65, 0.45, 0.7, 0.9, 0.55, 0.3, 0.6, 0.5, 0.8, 0.7, 0.4, 0.6, 0.35, 0.55, 0.75, 0.5, 0.25, 0.45, 0.3];

// Bruno's submission (sub-1) answers — the set shown in the grading view; scores still null (ungraded).
const answers: AnswerRow[] = [
  { id: 'an-1', submission_id: 'sub-1', question_id: 'q-1', text_value: null, choice_value: ['o1'], file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
  { id: 'an-2', submission_id: 'sub-1', question_id: 'q-2', text_value: null, choice_value: ['o1', 'o2'], file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
  { id: 'an-3', submission_id: 'sub-1', question_id: 'q-3', text_value: 'Proletariado é o conjunto de trabalhadores das fábricas que vendem sua força de trabalho em troca de salário.', choice_value: null, file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
  { id: 'an-4', submission_id: 'sub-1', question_id: 'q-4', text_value: 'Com as fábricas, o trabalho passou a ser dividido em tarefas repetitivas, com longas jornadas, ritmo das máquinas e vigilância. O artesão perdeu o controle do processo e virou operário assalariado.', choice_value: null, file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
  { id: 'an-5', submission_id: 'sub-1', question_id: 'q-5', text_value: null, choice_value: null, file_id: 'rec-sub1-q5', duration_s: 47, waveform: WAVE, score: null, feedback: null },
];

// Diego (STUDENT_ID = st-4) is mid-way through a-1: q1–q3 saved, q4 blank, q5 not yet recorded.
const studentAnswers: AnswerRow[] = [
  { id: 'san-1', submission_id: 'sub-4', question_id: 'q-1', text_value: null, choice_value: ['o1'], file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
  { id: 'san-2', submission_id: 'sub-4', question_id: 'q-2', text_value: null, choice_value: ['o1', 'o3'], file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
  { id: 'san-3', submission_id: 'sub-4', question_id: 'q-3', text_value: 'São os trabalhadores das fábricas.', choice_value: null, file_id: null, duration_s: null, waveform: null, score: null, feedback: null },
];

/** Assignments visible to the student surface (published only), with this student's submission status. */
const studentAssignments = assignments
  .filter((a) => a.status !== 'draft' && enrollMap[a.class_id]?.includes(STUDENT_ID))
  .map((a) => {
    const s = submissions.find((x) => x.assignment_id === a.id && x.student_id === STUDENT_ID);
    return { ...a, my_status: (s?.status ?? 'not_started') as SubmissionRow['status'] | 'not_started', my_score: s?.total_score ?? null };
  });

export const SAMPLE = {
  teacher: [TEACHER],
  classes,
  students,
  enrollments,
  links,
  assignments,
  questions,
  submissions,
  answers,
  studentAnswers,
  studentAssignments,
};
