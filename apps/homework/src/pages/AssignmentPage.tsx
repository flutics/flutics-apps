import { useState } from 'react';
import { Button, Dropdown, Input, InputNumber, Switch, theme } from 'antd';
import { CheckOutlined, CloseOutlined, DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { AnswerRow, AssignmentRow, QuestionRow, SubmissionRow } from '../data/model';
import { Avatar, EmptyState, Field, PageHeader, Panel, Pill, queryFallback, useBreakpoint } from '../flutics-ui';
import { AudioClip } from '../components/AudioClip';
import { QuestionKindTag } from '../components/QuestionKindTag';
import { ASSIGNMENT_STATUS, SUBMISSION_STATUS } from '../utils/labels';
import { clockTime, dateLabel, duration, dueBadge, relTime } from '../utils/time';
import { demo } from '../utils/demo';

function QuestionCard({ q }: { q: QuestionRow }) {
  const { token } = theme.useToken();
  return (
    <div style={{ padding: '14px 16px', border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 12, background: token.colorBgContainer }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 650, color: token.colorTextTertiary, width: 20 }}>{q.position}.</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 550, marginBottom: 8 }}>{q.prompt_md}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <QuestionKindTag kind={q.kind} />
            <Pill tone="neutral" dot={false}>{q.points} {q.points === 1 ? 'ponto' : 'pontos'}</Pill>
            {q.required && <Pill tone="neutral" dot={false}>Obrigatória</Pill>}
            {q.kind === 'audio' && q.audio_time_limit_s && <Pill tone="neutral" dot={false}>até {duration(q.audio_time_limit_s)}</Pill>}
          </div>
          {q.options && (
            <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 4 }}>
              {q.options.map((o) => {
                const right = q.correct?.includes(o.id);
                return (
                  <li key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: right ? token.colorSuccessText : token.colorTextSecondary }}>
                    {right ? <CheckOutlined style={{ color: token.colorSuccess }} /> : <span style={{ width: 14, height: 14, border: `1px solid ${token.colorBorder}`, borderRadius: q.kind === 'single_choice' ? 99 : 4, display: 'inline-block' }} />}
                    {o.label}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div style={{ display: 'flex', gap: 2 }}>
          <Button type="text" size="small" icon={<EditOutlined />} aria-label="Editar questão" onClick={demo('Editar questão')} />
          <Button type="text" size="small" icon={<DeleteOutlined />} aria-label="Excluir questão" onClick={demo('Excluir questão')} />
        </div>
      </div>
    </div>
  );
}

function AnswerBlock({ q, a }: { q: QuestionRow; a: AnswerRow | undefined }) {
  const { token } = theme.useToken();
  const quote = (text: string) => (
    <div style={{ padding: '10px 12px', borderRadius: 10, background: token.colorFillQuaternary, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{text}</div>
  );
  if (!a) return <span style={{ color: token.colorTextTertiary, fontSize: 13 }}>Sem resposta</span>;
  if (q.kind === 'audio' && a.waveform && a.duration_s != null) return <AudioClip waveform={a.waveform} seconds={a.duration_s} onPlay={demo('Reproduzir áudio')} />;
  if (q.kind === 'text' || q.kind === 'long_text') return a.text_value ? quote(a.text_value) : <span style={{ color: token.colorTextTertiary, fontSize: 13 }}>Sem resposta</span>;
  if (q.options) {
    const chosen = new Set(a.choice_value ?? []);
    const correct = new Set(q.correct ?? []);
    return (
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 4 }}>
        {q.options.map((o) => {
          const picked = chosen.has(o.id);
          const right = correct.has(o.id);
          const tone = picked && right ? token.colorSuccess : picked && !right ? token.colorError : token.colorTextTertiary;
          return (
            <li key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: picked ? token.colorText : token.colorTextTertiary, fontWeight: picked ? 600 : 400 }}>
              {picked ? (right ? <CheckOutlined style={{ color: tone }} /> : <CloseOutlined style={{ color: tone }} />) : <span style={{ width: 14 }} />}
              {o.label}
              {!picked && right && <span style={{ fontSize: 12, color: token.colorTextTertiary }}>(correta)</span>}
            </li>
          );
        })}
      </ul>
    );
  }
  return quote(a.text_value ?? '—');
}

function GradingDetail({ submissionId, questions }: { submissionId: string; questions: QuestionRow[] }) {
  const { token } = theme.useToken();
  // Local-only grading state (no backend): typed scores persist while this submission is open.
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const sub = useQuery<SubmissionRow>('t_submission', { submission_id: submissionId });
  const ans = useQuery<AnswerRow>('t_answers', { submission_id: submissionId });
  if (sub.error) return <ErrorInline />;
  if (sub.loading) return <EmptyState title="Carregando…" />;
  const s = sub.rows[0];
  if (!s) return <EmptyState title="Selecione uma entrega" description="Escolha um aluno na lista para corrigir." />;
  const byQ = new Map(ans.rows.map((a) => [a.question_id, a]));
  const st = SUBMISSION_STATUS[s.status];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar name={s.student_name} size={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 650 }}>{s.student_name}</div>
          <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{s.submitted_at ? `Entregue ${relTime(s.submitted_at)} · ${clockTime(s.submitted_at)}` : 'Ainda não entregue'}</div>
        </div>
        <Pill tone={st.tone}>{st.label}</Pill>
      </div>

      {questions.map((q) => {
        const a = byQ.get(q.id);
        return (
          <div key={q.id} style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>{q.position}. {q.prompt_md}</div>
              <QuestionKindTag kind={q.kind} />
            </div>
            <AnswerBlock q={q} a={a} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>Nota</span>
              <InputNumber size="small" min={0} max={q.points} value={q.id in scores ? scores[q.id] : a?.score ?? null} aria-label={`Nota da questão ${q.position}`} onChange={(v) => setScores((prev) => ({ ...prev, [q.id]: (v as number | null) }))} />
              <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>/ {q.points}</span>
              <Input size="small" placeholder="Comentário (opcional)" style={{ flex: 1 }} aria-label={`Comentário da questão ${q.position}`} />
            </div>
          </div>
        );
      })}

      <div style={{ borderTop: `1px solid ${token.colorBorderSecondary}`, paddingTop: 14, display: 'grid', gap: 10 }}>
        <Field label="Comentário geral para o aluno">
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} defaultValue={s.feedback ?? ''} placeholder="Escreva um retorno para o aluno" />
        </Field>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button onClick={demo('Salvar rascunho da correção')}>Salvar rascunho</Button>
          <Button type="primary" onClick={demo('Lançar nota')}>Lançar nota</Button>
        </div>
      </div>
    </div>
  );
}

function ErrorInline() {
  return <EmptyState title="Não foi possível carregar" description="Atualize a página e tente novamente." />;
}

export function AssignmentPage({ assignmentId }: { assignmentId: string }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(900);
  const asg = useQuery<AssignmentRow>('t_assignment', { assignment_id: assignmentId });
  const questions = useQuery<QuestionRow>('t_questions', { assignment_id: assignmentId });
  const subs = useQuery<SubmissionRow>('t_submissions', { assignment_id: assignmentId });
  const submitted = subs.rows.filter((s) => s.status !== 'in_progress');
  const [selected, setSelected] = useState<string>();
  const current = selected ?? submitted.find((s) => s.status === 'submitted')?.id ?? submitted[0]?.id;

  const fallback = queryFallback(asg, 'Avaliação');
  if (fallback) return <>{fallback}</>;
  const a = asg.rows[0];
  if (!a) return <><PageHeader title="Avaliação" back={{ to: '/turmas', label: 'Turma' }} /><Panel><EmptyState title="Avaliação não encontrada" /></Panel></>;

  const st = ASSIGNMENT_STATUS[a.status];
  const due = dueBadge(a.due_at);
  const sortedQ = [...questions.rows].sort((x, y) => x.position - y.position);

  return (
    <>
      <PageHeader
        title={a.title}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Pill tone={st.tone}>{st.label}</Pill>
          {due && a.status === 'published' && <Pill tone={due.tone}>{due.label}</Pill>}
          {a.due_at && <span>Entrega: {dateLabel(a.due_at)}</span>}
          <span>{a.total_points} pontos</span>
        </span>}
        back={{ to: `/turmas/${a.class_id}`, label: a.class_name }}
        extra={
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <Switch size="small" defaultChecked={a.grades_released} onChange={demo('Liberar notas aos alunos')} aria-label="Liberar notas" /> Notas liberadas
            </span>
            {a.status === 'draft' ? (
              <Button type="primary" onClick={demo('Publicar avaliação')}>Publicar</Button>
            ) : (
              <Button onClick={demo('Encerrar avaliação')}>Encerrar</Button>
            )}
            <Dropdown
              trigger={['click']}
              menu={{ items: [
                { key: 'edit', icon: <EditOutlined />, label: 'Editar avaliação', onClick: demo('Editar avaliação') },
                { key: 'del', icon: <DeleteOutlined />, danger: true, label: 'Excluir avaliação', onClick: demo('Excluir avaliação') },
              ] }}
            >
              <Button icon={<MoreOutlined />} aria-label="Mais ações" />
            </Dropdown>
          </>
        }
      />

      <div style={{ display: 'grid', gap: 16 }}>
        <Panel
          title={`Questões · ${a.question_count}`}
          extra={<Button size="small" type="primary" icon={<PlusOutlined />} onClick={demo('Adicionar questão')}>Adicionar</Button>}
        >
          {questions.error ? (
            <ErrorInline />
          ) : sortedQ.length ? (
            <div style={{ display: 'grid', gap: 10 }}>
              {sortedQ.map((q) => (
                <QuestionCard key={q.id} q={q} />
              ))}
            </div>
          ) : (
            <EmptyState title="Nenhuma questão" description="Adicione questões de texto, múltipla escolha ou áudio." action={{ label: 'Adicionar questão', onClick: demo('Adicionar questão') }} />
          )}
        </Panel>

        <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 320px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
          <Panel title={`Entregas · ${a.submitted_count}/${a.submission_count}`} padded={false}>
            {subs.error ? (
              <ErrorInline />
            ) : subs.rows.length ? (
              <div>
                {subs.rows.map((s) => {
                  const sst = SUBMISSION_STATUS[s.status];
                  const active = s.id === current;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelected(s.id)}
                      className="inv-rowcard"
                      aria-current={active ? 'true' : undefined}
                      disabled={s.status === 'in_progress'}
                      style={{
                        all: 'unset', boxSizing: 'border-box', width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                        padding: '11px 14px', borderBottom: `1px solid ${token.colorBorderSecondary}`,
                        cursor: s.status === 'in_progress' ? 'default' : 'pointer',
                        opacity: s.status === 'in_progress' ? 0.55 : 1,
                        background: active ? `${token.colorPrimary}12` : undefined,
                        boxShadow: active ? `inset 3px 0 0 ${token.colorPrimary}` : undefined,
                      }}
                    >
                      <Avatar name={s.student_name} size={30} tone="neutral" />
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: active ? 600 : 500 }}>{s.student_name}</span>
                      {s.status === 'graded' && s.total_score != null ? (
                        <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 13, color: token.colorTextSecondary }}>{s.total_score}/{a.total_points}</span>
                      ) : (
                        <Pill tone={sst.tone} dot={false}>{sst.label}</Pill>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="Sem entregas" description="As entregas dos alunos aparecem aqui." />
            )}
          </Panel>

          <Panel title="Correção">
            {current ? <GradingDetail key={current} submissionId={current} questions={sortedQ} /> : <EmptyState title="Selecione uma entrega" description="Escolha um aluno na lista ao lado para corrigir." />}
          </Panel>
        </div>
      </div>
    </>
  );
}
