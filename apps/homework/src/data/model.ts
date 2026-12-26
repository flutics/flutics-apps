/**
 * Row shapes for the Tarefas (homework) v1 data model. Field names and enums mirror the
 * flutics.yaml tables that Composer will add when the backend is wired; `*_name` and `*_count`
 * fields are display columns joined by the teacher/student queries. UI reads these via @flutics/sdk
 * queries; nothing here touches the network.
 */

export type QuestionKind = 'text' | 'long_text' | 'audio' | 'single_choice' | 'multi_choice';
export type AssignmentStatus = 'draft' | 'published' | 'closed';
export type SubmissionStatus = 'in_progress' | 'submitted' | 'graded';

export type ClassRow = {
  id: string;
  name: string;
  section: string | null;
  color: string | null;
  owner_id: string;
  /** Joined counts for list/detail. */
  student_count: number;
  assignment_count: number;
};

export type StudentRow = {
  id: string;
  name: string;
  email: string | null;
  owner_id: string;
};

export type EnrollmentRow = {
  id: string;
  class_id: string;
  student_id: string;
  /** Joined. */
  student_name: string;
  student_email: string | null;
};

export type StudentLinkRow = {
  id: string;
  student_id: string;
  /** Only the hash is stored; the raw token is shown once at creation. */
  token_hash: string;
  revoked_at: string | null;
  last_opened_at: string | null;
  /** Joined. */
  student_name: string;
};

export type AssignmentRow = {
  id: string;
  class_id: string;
  title: string;
  instructions_md: string | null;
  due_at: string | null;
  status: AssignmentStatus;
  grades_released: boolean;
  /** Joined counts for list/detail. */
  class_name: string;
  question_count: number;
  submission_count: number;
  submitted_count: number;
  graded_count: number;
  total_points: number;
};

export type QuestionRow = {
  id: string;
  assignment_id: string;
  position: number;
  kind: QuestionKind;
  prompt_md: string;
  /** Choice questions only. */
  options: { id: string; label: string }[] | null;
  /** Grading key: choice id(s) for choice kinds, null otherwise. */
  correct: string[] | null;
  points: number;
  /** Audio questions only. */
  audio_time_limit_s: number | null;
  required: boolean;
};

export type SubmissionRow = {
  id: string;
  assignment_id: string;
  student_id: string;
  status: SubmissionStatus;
  started_at: string | null;
  submitted_at: string | null;
  graded_at: string | null;
  total_score: number | null;
  feedback: string | null;
  /** Joined. */
  student_name: string;
  assignment_title: string;
};

export type AnswerRow = {
  id: string;
  submission_id: string;
  question_id: string;
  text_value: string | null;
  choice_value: string[] | null;
  /** Audio recording blob id; the player resolves it, never shown raw. */
  file_id: string | null;
  duration_s: number | null;
  /** Normalized 0..1 bars for the audio player. */
  waveform: number[] | null;
  score: number | null;
  feedback: string | null;
};
