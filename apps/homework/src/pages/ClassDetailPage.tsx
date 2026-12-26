import { Button, Dropdown, Table, Tabs, theme } from 'antd';
import { DeleteOutlined, EditOutlined, LinkOutlined, MoreOutlined, PlusOutlined, UserAddOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { AssignmentRow, ClassRow, EnrollmentRow, StudentLinkRow } from '../data/model';
import { Avatar, EmptyState, PageHeader, Panel, Pill, RowCard, queryFallback } from '../flutics-ui';
import { ASSIGNMENT_STATUS } from '../utils/labels';
import { dateLabel, dueBadge } from '../utils/time';
import { demo } from '../utils/demo';

function AssignmentRowItem({ a }: { a: AssignmentRow }) {
  const { token } = theme.useToken();
  const st = ASSIGNMENT_STATUS[a.status];
  const due = dueBadge(a.due_at);
  return (
    <RowCard onClick={() => navigateApp(`/avaliacoes/${a.id}`)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary }}>
            {a.question_count} questões · {a.total_points} pts · {a.submitted_count}/{a.submission_count} entregues
          </div>
        </div>
        {due && a.status === 'published' && <Pill tone={due.tone}>{due.label}</Pill>}
        <Pill tone={st.tone}>{st.label}</Pill>
      </div>
    </RowCard>
  );
}

function AssignmentsTab({ classId }: { classId: string }) {
  const q = useQuery<AssignmentRow>('t_class_assignments', { class_id: classId });
  if (q.error) return <EmptyState title="Erro ao carregar" description="Atualize a página e tente novamente." />;
  if (q.loading) return <EmptyState title="Carregando…" />;
  if (!q.rows.length) return <EmptyState title="Nenhuma avaliação" description="Crie a primeira avaliação desta turma." action={{ label: 'Nova avaliação', onClick: demo('Nova avaliação') }} />;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {q.rows.map((a) => (
        <AssignmentRowItem key={a.id} a={a} />
      ))}
    </div>
  );
}

function StudentsTab({ classId }: { classId: string }) {
  const q = useQuery<EnrollmentRow>('t_class_students', { class_id: classId });
  if (q.error) return <EmptyState title="Erro ao carregar" />;
  if (!q.loading && !q.rows.length) return <EmptyState title="Nenhum aluno" description="Matricule alunos para liberar o acesso." action={{ label: 'Matricular aluno', onClick: demo('Matricular aluno') }} />;
  return (
    <Table
      rowKey="id"
      dataSource={q.rows}
      loading={q.loading}
      pagination={false}
      scroll={{ x: 'max-content' }}
      columns={[
        { title: 'Aluno', dataIndex: 'student_name', render: (name: string) => (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Avatar name={name} size={28} tone="neutral" /> {name}
          </span>
        ) },
        { title: 'E-mail', dataIndex: 'student_email', render: (e: string | null) => e ?? '—' },
        { title: '', key: 'act', width: 48, render: () => <Button type="text" size="small" icon={<DeleteOutlined />} aria-label="Remover da turma" onClick={demo('Remover da turma')} /> },
      ]}
    />
  );
}

function LinksTab({ classId }: { classId: string }) {
  const q = useQuery<StudentLinkRow>('t_links', { class_id: classId });
  if (q.error) return <EmptyState title="Erro ao carregar" />;
  if (!q.loading && !q.rows.length) return <EmptyState icon={<LinkOutlined />} title="Nenhum link" description="Gere um link por aluno para que respondam pelo celular." action={{ label: 'Gerar link', onClick: demo('Gerar link') }} />;
  return (
    <Table
      rowKey="id"
      dataSource={q.rows}
      loading={q.loading}
      pagination={false}
      scroll={{ x: 'max-content' }}
      columns={[
        { title: 'Aluno', dataIndex: 'student_name' },
        { title: 'Último acesso', dataIndex: 'last_opened_at', render: (d: string | null) => (d ? dateLabel(d) : 'Nunca aberto') },
        { title: 'Situação', key: 'status', render: (_: unknown, r: StudentLinkRow) => (r.revoked_at ? <Pill tone="danger">Revogado</Pill> : <Pill tone="success">Ativo</Pill>) },
        {
          title: '',
          key: 'act',
          width: 48,
          render: (_: unknown, r: StudentLinkRow) => (
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  { key: 'copy', label: 'Copiar link', onClick: demo('Copiar link') },
                  r.revoked_at
                    ? { key: 'new', label: 'Gerar novo link', onClick: demo('Gerar novo link') }
                    : { key: 'revoke', label: 'Revogar', onClick: demo('Revogar link') },
                  { key: 'del', label: 'Excluir', danger: true, onClick: demo('Excluir link') },
                ],
              }}
            >
              <Button type="text" size="small" icon={<MoreOutlined />} aria-label="Ações do link" />
            </Dropdown>
          ),
        },
      ]}
    />
  );
}

export function ClassDetailPage({ classId }: { classId: string }) {
  const cls = useQuery<ClassRow>('t_class', { class_id: classId });
  const fallback = queryFallback(cls, 'Turma');
  if (fallback) return <>{fallback}</>;
  const c = cls.rows[0];
  if (!c) return <><PageHeader title="Turma" back={{ to: '/turmas', label: 'Turmas' }} /><Panel><EmptyState title="Turma não encontrada" description="Ela pode ter sido removida." /></Panel></>;

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`${c.student_count} alunos · ${c.assignment_count} avaliações`}
        eyebrow={c.section ?? undefined}
        back={{ to: '/turmas', label: 'Turmas' }}
        extra={
          <>
            <Button type="primary" icon={<PlusOutlined />} onClick={demo('Nova avaliação')}>
              Nova avaliação
            </Button>
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  { key: 'add', icon: <UserAddOutlined />, label: 'Adicionar aluno', onClick: demo('Adicionar aluno') },
                  { key: 'edit', icon: <EditOutlined />, label: 'Editar turma', onClick: demo('Editar turma') },
                  { key: 'del', icon: <DeleteOutlined />, danger: true, label: 'Excluir turma', onClick: demo('Excluir turma') },
                ],
              }}
            >
              <Button icon={<MoreOutlined />} aria-label="Mais ações" />
            </Dropdown>
          </>
        }
      />
      <Panel padded={false}>
        <div style={{ padding: '4px 18px 10px' }}>
          <Tabs
            items={[
              { key: 'avaliacoes', label: 'Avaliações', children: <AssignmentsTab classId={classId} /> },
              { key: 'alunos', label: 'Alunos', children: <StudentsTab classId={classId} /> },
              { key: 'links', label: 'Links de acesso', children: <LinksTab classId={classId} /> },
            ]}
          />
        </div>
      </Panel>
    </>
  );
}
