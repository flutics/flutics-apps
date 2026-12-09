import { Form, Input, InputNumber, Select } from 'antd';
import { action, navigateApp, query } from '@flutics/sdk';
import type { BoardRow, IssueRow, SprintRow } from '../data/model';
import { FormDrawer, notifyChanged, useOptions } from '../flutics-ui';
import { useApp } from '../state/app';
import { AREA, BOARD_COLUMNS, PLAN, PRIORITY, STATUS, options } from '../utils/labels';

const required = [{ required: true, whitespace: true }];

/** Create actions omit empty fields (so column defaults apply); updates send null to clear them. */
export function actionArgs(values: object, editing: boolean) {
  return Object.fromEntries(
    Object.entries(values)
      .map(([k, v]) => [k, v === '' || v === undefined ? null : v])
      .filter(([, v]) => editing || v !== null),
  );
}

async function save(id: string, args: Record<string, unknown>) {
  await action(id, args);
  notifyChanged();
}

/** Board members, plus the current owner so a removed member still shows by name. */
function useOwnerOptions(board: BoardRow | undefined, current: string | null | undefined) {
  const { people } = useApp();
  return people.rows.filter((p) => board?.members.includes(p.id) || p.id === current).map((p) => ({ value: p.id, label: p.name }));
}

export function IssueDrawer() {
  const { editing, close, boards, board } = useApp();
  const open = editing?.kind === 'issue';
  const issue = editing?.kind === 'issue' ? editing.issue : undefined;
  const target = issue ? boards.rows.find((b) => b.id === issue.board_id) : board;
  const members = useOwnerOptions(target, issue?.owner_id);
  const args = open && target ? { board_id: target.id } : null;
  const sprints = useOptions<SprintRow>('list_sprints', args, (s) => ({ value: s.id, label: s.name }));
  const parents = useOptions<IssueRow>('list_issues', args, (i) => ({ value: i.id, label: `${i.issue_key} · ${i.title}` }));

  return (
    <FormDrawer
      open={open}
      title={issue ? `Etiquetas e pai · ${issue.issue_key}` : `Nova issue · ${target?.name ?? ''}`}
      submitLabel={issue ? 'Salvar' : 'Criar issue'}
      recordId={issue?.id}
      initialValues={issue ?? { status: (editing?.kind === 'issue' && editing.status) || 'backlog', priority: 'none', area: 'product', labels: [] }}
      onClose={close}
      onSubmit={async (values: Partial<IssueRow>) => {
        if (issue) return save('update_issue', { id: issue.id, ...actionArgs(values, true) });
        await save('create_issue', { board_id: target!.id, ...actionArgs(values, false) });
        // The platform does not return the new key to every caller; the newest number is ours or newer.
        const rows = (await query<IssueRow>('list_issues', { board_id: target!.id, search: values.title })).rows;
        const created = rows.sort((a, b) => b.key_num - a.key_num)[0];
        if (created) navigateApp(`/issue/${created.issue_key}`);
      }}
    >
      {!issue && (
        <>
      <Form.Item name="title" label="Título" rules={required}>
        <Input maxLength={200} autoFocus />
      </Form.Item>
      <Form.Item name="description" label="Descrição">
        <Input.TextArea autoSize={{ minRows: 3, maxRows: 10 }} maxLength={8000} />
      </Form.Item>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', columnGap: 12 }}>
        {!issue && (
          <Form.Item name="status" label="Status">
            <Select options={BOARD_COLUMNS.map((s) => ({ value: s, label: STATUS[s].label }))} />
          </Form.Item>
        )}
        <Form.Item name="priority" label="Prioridade">
          <Select options={options(PRIORITY)} />
        </Form.Item>
        <Form.Item name="area" label="Área">
          <Select options={options(AREA)} />
        </Form.Item>
        <Form.Item name="owner_id" label="Responsável">
          <Select allowClear showSearch optionFilterProp="label" options={members} />
        </Form.Item>
        <Form.Item name="sprint_id" label="Sprint">
          <Select allowClear options={sprints.options} loading={sprints.loading} />
        </Form.Item>
        <Form.Item name="estimate" label="Estimativa (pontos)">
          <InputNumber min={0} max={100} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="plan" label="Plano">
          <Select allowClear options={options(PLAN)} />
        </Form.Item>
      </div>
        </>
      )}
      <Form.Item name="labels" label="Etiquetas">
        <Select mode="tags" maxCount={20} tokenSeparators={[',']} open={false} suffixIcon={null} placeholder="Digite e pressione Enter" />
      </Form.Item>
      <Form.Item name="parent_id" label="Issue pai">
        <Select allowClear showSearch optionFilterProp="label" options={parents.options.filter((o) => o.value !== issue?.id)} loading={parents.loading} />
      </Form.Item>
    </FormDrawer>
  );
}

export function BoardDrawer() {
  const { editing, close, people, user, setBoardId } = useApp();
  const open = editing?.kind === 'board';
  const board = editing?.kind === 'board' ? editing.board : undefined;
  return (
    <FormDrawer
      open={open}
      title={board ? 'Editar quadro' : 'Novo quadro'}
      submitLabel={board ? 'Salvar' : 'Criar quadro'}
      recordId={board?.id}
      initialValues={board ?? { members: user ? [user.id] : [] }}
      onClose={close}
      onSubmit={async (values: Partial<BoardRow>) => {
        const { name, description, members, key_prefix } = values;
        if (board) {
          await save('update_board', { id: board.id, ...actionArgs({ name, description }, true) });
          return save('set_board_members', { board_id: board.id, members });
        }
        await save('create_board', actionArgs({ name, key_prefix, description, members }, false));
        const created = (await query<BoardRow>('list_boards', {})).rows.find((b) => b.key_prefix === key_prefix?.trim().toUpperCase());
        if (created) setBoardId(created.id);
      }}
    >
      <Form.Item name="name" label="Nome" rules={required}>
        <Input maxLength={80} />
      </Form.Item>
      <Form.Item
        name="key_prefix"
        label="Prefixo das issues"
        extra={board ? 'O prefixo não muda depois de criado.' : 'De 2 a 6 letras ou números, por exemplo FLU.'}
        rules={[{ required: true, pattern: /^[A-Za-z][A-Za-z0-9]{1,5}$/, message: 'Use de 2 a 6 letras ou números, começando com letra.' }]}
      >
        <Input maxLength={6} disabled={!!board} />
      </Form.Item>
      <Form.Item name="description" label="Descrição">
        <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={400} />
      </Form.Item>
      <Form.Item name="members" label="Membros" extra={board ? 'Só membros e administradores veem o quadro. Se você sair, ele some da sua lista.' : 'Só membros e administradores veem o quadro. Você entra como membro.'}>
        <Select
          mode="multiple"
          optionFilterProp="label"
          options={people.rows.map((p) => ({ value: p.id, label: p.name, disabled: !board && p.id === user?.id }))}
        />
      </Form.Item>
    </FormDrawer>
  );
}

export function SprintDrawer() {
  const { editing, close, board } = useApp();
  const open = editing?.kind === 'sprint';
  const sprint = editing?.kind === 'sprint' ? editing.sprint : undefined;
  return (
    <FormDrawer
      open={open}
      title={sprint ? 'Editar sprint' : 'Novo sprint'}
      submitLabel={sprint ? 'Salvar' : 'Criar sprint'}
      recordId={sprint?.id}
      initialValues={sprint}
      onClose={close}
      onSubmit={(values: Partial<SprintRow>) =>
        sprint ? save('update_sprint', { id: sprint.id, ...actionArgs(values, true) }) : save('create_sprint', { board_id: board!.id, ...actionArgs(values, false) })
      }
    >
      <Form.Item name="name" label="Nome" rules={required}>
        <Input maxLength={80} />
      </Form.Item>
      <Form.Item name="goal" label="Objetivo">
        <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={400} />
      </Form.Item>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 12 }}>
        <Form.Item name="start_date" label="Início">
          <Input type="date" />
        </Form.Item>
        <Form.Item
          name="end_date"
          label="Fim"
          dependencies={['start_date']}
          rules={[({ getFieldValue }) => ({ validator: (_, v) => (v && v < getFieldValue('start_date') ? Promise.reject(new Error('O fim vem antes do início.')) : Promise.resolve()) })]}
        >
          <Input type="date" />
        </Form.Item>
      </div>
      <Form.Item name="capacity" label="Capacidade (pontos)">
        <InputNumber min={0} max={1000} precision={0} style={{ width: '100%' }} />
      </Form.Item>
    </FormDrawer>
  );
}
