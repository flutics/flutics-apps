import { useState } from 'react';
import { Button, Checkbox, Input, Radio, theme } from 'antd';
import { AudioOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { AnswerRow, AssignmentRow, QuestionRow } from '../../data/model';
import { EmptyState, ErrorState, PageSkeleton, Panel, Pill } from '../../flutics-ui';
import { StudentShell } from '../../layout/StudentShell';
import { AudioClip } from '../../components/AudioClip';
import { duration } from '../../utils/time';
import { demo } from '../../utils/demo';

type Draft = { text?: string; choice?: string[] };

function AudioAnswer({ q, saved }: { q: QuestionRow; saved: AnswerRow | undefined }) {
  const { token } = theme.useToken();
  if (saved?.waveform && saved.duration_s != null) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        <AudioClip waveform={saved.waveform} seconds={saved.duration_s} onPlay={demo('Reproduzir áudio')} />
        <Button block icon={<AudioOutlined />} onClick={demo('Regravar resposta')}>
          Regravar
        </Button>
      </div>
    );
  }
  return (
    <div style={{ display: 'grid', gap: 10, placeItems: 'center', padding: '8px 0' }}>
      <button
        type="button"
        onClick={demo('Gravar resposta')}
        aria-label="Gravar resposta em áudio"
        style={{ all: 'unset', cursor: 'pointer', width: 64, height: 64, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', fontSize: 26, background: token.colorPrimary, boxShadow: `0 6px 16px ${token.colorPrimary}55` }}
      >
        <AudioOutlined />
      </button>
      <div style={{ fontSize: 12.5, color: token.colorTextSecondary, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <ClockCircleOutlined /> Toque para gravar{q.audio_time_limit_s ? ` · até ${duration(q.audio_time_limit_s)}` : ''}
      </div>
    </div>
  );
}

function QuestionBlock({ q, index, total, draft, saved, onChange }: { q: QuestionRow; index: number; total: number; draft: Draft; saved: AnswerRow | undefined; onChange: (d: Draft) => void }) {
  const { token } = theme.useToken();
  return (
    <Panel>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 12.5, color: token.colorTextTertiary, fontWeight: 600 }}>Questão {index + 1} de {total}</span>
        <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>{q.points} {q.points === 1 ? 'ponto' : 'pontos'}{q.required ? ' · obrigatória' : ''}</span>
      </div>
      <div style={{ fontWeight: 600, fontSize: 15.5, lineHeight: 1.4, marginBottom: 14 }}>{q.prompt_md}</div>
      {q.kind === 'single_choice' && q.options && (
        <Radio.Group value={draft.choice?.[0]} onChange={(e) => onChange({ choice: [e.target.value] })} style={{ display: 'grid', gap: 8, width: '100%' }}>
          {q.options.map((o) => (
            <Radio key={o.id} value={o.id} style={{ padding: '10px 12px', border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 10, margin: 0 }}>
              {o.label}
            </Radio>
          ))}
        </Radio.Group>
      )}
      {q.kind === 'multi_choice' && q.options && (
        <Checkbox.Group value={draft.choice} onChange={(v) => onChange({ choice: v as string[] })} style={{ display: 'grid', gap: 8, width: '100%' }}>
          {q.options.map((o) => (
            <Checkbox key={o.id} value={o.id} style={{ padding: '10px 12px', border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 10, margin: 0, width: '100%' }}>
              {o.label}
            </Checkbox>
          ))}
        </Checkbox.Group>
      )}
      {q.kind === 'text' && (
        <Input value={draft.text} onChange={(e) => onChange({ text: e.target.value })} onBlur={demo('Resposta salva')} placeholder="Sua resposta" />
      )}
      {q.kind === 'long_text' && (
        <Input.TextArea value={draft.text} onChange={(e) => onChange({ text: e.target.value })} onBlur={demo('Resposta salva')} autoSize={{ minRows: 3, maxRows: 8 }} placeholder="Escreva sua resposta" />
      )}
      {q.kind === 'audio' && <AudioAnswer q={q} saved={saved} />}
    </Panel>
  );
}

function hasAnswer(q: QuestionRow, draft: Draft, saved: AnswerRow | undefined): boolean {
  if (q.kind === 'audio') return !!saved?.file_id;
  if (q.kind === 'text' || q.kind === 'long_text') return !!(draft.text && draft.text.trim());
  return !!(draft.choice && draft.choice.length);
}

export function StudentAnswerPage({ assignmentId }: { assignmentId: string }) {
  const info = useQuery<AssignmentRow>('s_instructions', { assignment_id: assignmentId });
  const questions = useQuery<QuestionRow>('s_questions', { assignment_id: assignmentId });
  const answers = useQuery<AnswerRow>('s_answers', { assignment_id: assignmentId });
  const savedByQ = new Map(answers.rows.map((a) => [a.question_id, a]));

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const seed = (q: QuestionRow): Draft => {
    if (drafts[q.id]) return drafts[q.id];
    const a = savedByQ.get(q.id);
    return a ? { text: a.text_value ?? undefined, choice: a.choice_value ?? undefined } : {};
  };

  const a = info.rows[0];
  const sortedQ = [...questions.rows].sort((x, y) => x.position - y.position);
  const answered = sortedQ.filter((q) => hasAnswer(q, seed(q), savedByQ.get(q.id))).length;

  return (
    <StudentShell title={a?.title ?? 'Tarefa'}>
      {info.error || questions.error ? (
        <Panel>
          <ErrorState description="Verifique sua conexão e tente novamente." onRetry={() => { void info.refetch(); void questions.refetch(); }} />
        </Panel>
      ) : info.loading || questions.loading ? (
        <PageSkeleton />
      ) : !a ? (
        <Panel>
          <EmptyState title="Tarefa indisponível" description="O link pode ter expirado. Peça um novo ao professor." />
        </Panel>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {a.instructions_md && (
            <Panel>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Instruções</div>
              <div style={{ fontSize: 14, lineHeight: 1.55, color: 'inherit', whiteSpace: 'pre-wrap' }}>{a.instructions_md}</div>
            </Panel>
          )}
          {sortedQ.length ? (
            sortedQ.map((q, i) => (
              <QuestionBlock key={q.id} q={q} index={i} total={sortedQ.length} draft={seed(q)} saved={savedByQ.get(q.id)} onChange={(d) => setDrafts((prev) => ({ ...prev, [q.id]: { ...seed(q), ...d } }))} />
            ))
          ) : (
            <Panel>
              <EmptyState title="Sem questões" description="Esta tarefa ainda não tem questões." />
            </Panel>
          )}

          {sortedQ.length > 0 && (
            <div style={{ position: 'sticky', bottom: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0 4px' }}>
              <Pill tone={answered === sortedQ.length ? 'success' : 'neutral'}>{answered}/{sortedQ.length} respondidas</Pill>
              <Button type="primary" block onClick={demo('Enviar respostas')} style={{ flex: 1 }}>
                Enviar respostas
              </Button>
            </div>
          )}
        </div>
      )}
    </StudentShell>
  );
}
