import { useMemo, useState } from 'react';
import { Button, Checkbox, Form, Input, InputNumber, Modal, Select, Table } from 'antd';
import { ArrowLeftOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill, Sku, queryFallback, tabular } from '../components/ui';
import { useDebounced } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { formatDate, formatQty, relativeTime } from '../utils/labels';
import { stocktakeDiff, summarize } from '../utils/stocktake';

type SessionRow = {
  id: string;
  reference: string;
  status: string;
  location: string;
  category: string | null;
  created_at: string;
  finalized_at: string | null;
  lines_counted: number;
  lines_total: number;
  changed: number | null;
};

type LineRow = {
  id: string;
  sku: string;
  name: string;
  uom: string;
  lot_key: string;
  location_name: string;
  expected: number;
  counted: number | null;
  reserved: number;
};

const STATUS: Record<string, { label: string; tone: 'neutral' | 'success' | 'warning' }> = {
  draft: { label: 'Rascunho', tone: 'warning' },
  finalized: { label: 'Finalizada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
};

export function StocktakePage() {
  const sessions = useQuery<SessionRow>('count_sessions_list');
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const [selectedId, setSelectedId] = useState<string>();
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();
  const { run, busy } = useRun();

  const sessionsFallback = queryFallback(sessions, 'Inventário');
  if (sessionsFallback) return sessionsFallback;

  if (!selectedId) {
    return (
      <>
        <PageHeader
          title="Inventário"
          subtitle="Sessões de contagem em rascunho — finalize para ajustar só as divergências preenchidas."
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setCreateOpen(true); }} loading={busy === 'create_count_session'}>
              Nova contagem
            </Button>
          }
        />
        <Panel padded={false}>
          <Table<SessionRow>
            size="middle"
            pagination={false}
            dataSource={sessions.rows}
            rowKey="id"
            scroll={{ x: 640 }}
            locale={{ emptyText: <EmptyState title="Nenhuma sessão de contagem" description="Abra uma nova contagem para gerar linhas a partir do saldo atual." /> }}
            onRow={(r) => ({ onClick: () => setSelectedId(r.id), style: { cursor: 'pointer' } })}
            columns={[
              { title: 'Referência', dataIndex: 'reference' },
              { title: 'Local', dataIndex: 'location' },
              {
                title: 'Status',
                dataIndex: 'status',
                render: (s: string) => {
                  const st = STATUS[s] ?? { label: s, tone: 'neutral' as const };
                  return <Pill tone={st.tone}>{st.label}</Pill>;
                },
              },
              { title: 'Criada', dataIndex: 'created_at', render: (d: string) => relativeTime(d) },
              {
                title: 'Linhas contadas/total',
                key: 'lines',
                align: 'right',
                onCell: () => ({ style: tabular }),
                render: (_: unknown, r) => `${r.lines_counted}/${r.lines_total}`,
              },
            ]}
          />
        </Panel>
        <CreateModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          form={form}
          locations={locations.rows}
          busy={busy === 'create_count_session'}
          onSubmit={async () => {
            const v = await form.validateFields();
            const ref = String(v.reference).trim();
            const ok = await run(
              'create_count_session',
              {
                reference: ref,
                location_id: v.location_id || undefined,
                category: v.category ? String(v.category).trim() : undefined,
                notes: v.notes ? String(v.notes).trim() : undefined,
                client_ref: crypto.randomUUID(),
              },
              { success: 'Contagem aberta', refetch: [sessions] },
            );
            if (!ok) return;
            setCreateOpen(false);
            const sid = (ok as { session_id?: string }).session_id;
            if (sid) setSelectedId(sid);
            else {
              await sessions.refetch();
              const hit = sessions.rows.find((s) => s.reference === ref) ?? sessions.rows[0];
              if (hit) setSelectedId(hit.id);
            }
          }}
        />
      </>
    );
  }

  return <SessionDetail sessionId={selectedId} onBack={() => setSelectedId(undefined)} sessions={sessions} run={run} busy={busy} />;
}

function SessionDetail({
  sessionId,
  onBack,
  sessions,
  run,
  busy,
}: {
  sessionId: string;
  onBack: () => void;
  sessions: { rows: SessionRow[]; refetch: () => Promise<unknown> };
  run: ReturnType<typeof useRun>['run'];
  busy: string | null;
}) {
  const session = sessions.rows.find((s) => s.id === sessionId);
  const readOnly = !session || session.status !== 'draft';

  const [term, setTerm] = useState('');
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [draftCounts, setDraftCounts] = useState<Record<string, number | null>>({});
  const q = useDebounced(term.trim()).toLowerCase();
  // All lines are loaded once: stats and the finalize count must not depend on the search or the filter.
  const lines = useQuery<LineRow>('count_session_lines_list', { session_id: sessionId }, { enabled: Boolean(sessionId) });

  const lineRows = useMemo(
    () =>
      lines.rows.map((r) => ({
        ...r,
        key: r.id,
        expected: Number(r.expected),
        counted: r.counted == null ? null : Number(r.counted),
        reserved: Number(r.reserved),
      })),
    [lines.rows],
  );

  // An explicit null draft (cleared input) must win over the saved count.
  const countOf = (r: { id: string; counted: number | null }) => (r.id in draftCounts ? draftCounts[r.id] : r.counted);
  const stats = useMemo(() => summarize(lineRows.map((r) => ({ expected: r.expected, counted: countOf(r) }))), [lineRows, draftCounts]);
  const adjustments = useMemo(
    () => lineRows.filter((r) => { const c = countOf(r); return c != null && c !== r.expected; }).length,
    [lineRows, draftCounts],
  );
  const visibleRows = useMemo(
    () => lineRows.filter((r) => (!q || r.sku.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) && (!onlyDiff || (countOf(r) != null && countOf(r) !== r.expected))),
    [lineRows, draftCounts, q, onlyDiff],
  );

  const linesFallback = queryFallback(lines, 'Inventário');
  if (linesFallback) return linesFallback;

  if (!session) {
    return (
      <>
        <PageHeader title="Inventário" />
        <EmptyState title="Sessão não encontrada" action={{ label: 'Voltar', onClick: onBack }} />
      </>
    );
  }

  const st = STATUS[session.status] ?? { label: session.status, tone: 'neutral' as const };

  const commitLine = async (lineId: string, counted: number | null) => {
    const row = lineRows.find((r) => r.id === lineId);
    const prev = row?.counted ?? null;
    if (counted === prev) {
      setDraftCounts((d) => { const n = { ...d }; delete n[lineId]; return n; });
      return;
    }
    await run(counted == null ? 'clear_count_line' : 'set_count_line', counted == null ? { line_id: lineId } : { line_id: lineId, counted }, { key: lineId, refetch: [lines, sessions] });
    setDraftCounts((d) => { const n = { ...d }; delete n[lineId]; return n; });
  };

  const finalize = () => {
    Modal.confirm({
      title: 'Finalizar e ajustar estoque?',
      content: `Serão registrados ${adjustments} movimento(s) de ajuste para as linhas contadas com divergência.`,
      okText: 'Finalizar',
      cancelText: 'Voltar',
      onOk: () =>
        run('finalize_count_session', { session_id: sessionId }, { success: 'Contagem finalizada', flushAlerts: true, refetch: [sessions, lines] }),
    });
  };

  const cancelSession = () => {
    Modal.confirm({
      title: 'Cancelar contagem?',
      content: 'Nenhum ajuste de estoque será feito.',
      okText: 'Cancelar contagem',
      okButtonProps: { danger: true },
      cancelText: 'Voltar',
      onOk: () => run('cancel_count_session', { session_id: sessionId }, { success: 'Contagem cancelada', refetch: [sessions, lines] }),
    });
  };

  return (
    <>
      <PageHeader title="Inventário" subtitle={session.reference} />
      <Panel>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 16 }}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={onBack}>
            Voltar
          </Button>
          <Pill tone={st.tone}>{st.label}</Pill>
          <span style={{ opacity: 0.75 }}>{session.location}</span>
          {session.category && <span style={{ opacity: 0.65 }}>{session.category}</span>}
          <span style={{ opacity: 0.65, fontSize: 13 }}>
            Criada {relativeTime(session.created_at)}
            {session.finalized_at && ` · Finalizada ${formatDate(session.finalized_at)}`}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 16 }}>
          {([
            ['Itens contados', stats.counted],
            ['Divergências', stats.divergences],
            ['Sobras', stats.overages],
            ['Faltas', stats.shortages],
          ] as const).map(([label, n]) => (
            <div key={label}>
              <div style={{ fontSize: 12, opacity: 0.65 }}>{label}</div>
              <div style={{ ...tabular, fontSize: 20, fontWeight: 600 }}>{n}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12, alignItems: 'center' }}>
          <Input.Search style={{ maxWidth: 280 }} placeholder="Buscar SKU ou nome" allowClear value={term} onChange={(e) => setTerm(e.target.value)} />
          <Checkbox checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)}>
            Apenas divergências
          </Checkbox>
        </div>
        <Table<LineRow>
          size="middle"
          pagination={false}
          loading={lines.loading}
          dataSource={visibleRows}
          rowKey="id"
          scroll={{ x: 720 }}
          locale={{ emptyText: <EmptyState title="Nenhuma linha nesta sessão" /> }}
          columns={[
            {
              title: 'Item',
              key: 'item',
              render: (_: unknown, r) => (
                <>
                  <div>{r.name}</div>
                  <Sku>{r.sku}</Sku>
                </>
              ),
            },
            {
              title: 'Local / Lote',
              key: 'loc',
              render: (_: unknown, r) => (
                <>
                  <div>{r.location_name}</div>
                  {r.lot_key ? <div style={{ opacity: 0.65 }}>Lote {r.lot_key}</div> : null}
                </>
              ),
            },
            { title: 'Esperado', dataIndex: 'expected', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            {
              title: 'Contado',
              key: 'counted',
              align: 'right',
              render: (_: unknown, r) => {
                const val = countOf(r);
                if (readOnly) return <span style={tabular}>{val == null ? '—' : formatQty(val, r.uom)}</span>;
                return (
                  <InputNumber
                    min={0}
                    aria-label={`Contagem de ${r.sku}`}
                    value={val}
                    onChange={(v) => setDraftCounts((d) => ({ ...d, [r.id]: v }))}
                    onBlur={() => void commitLine(r.id, countOf(r))}
                    disabled={busy === r.id}
                    style={{ width: 120 }}
                  />
                );
              },
            },
            {
              title: 'Diferença',
              key: 'diff',
              align: 'right',
              onCell: () => ({ style: tabular }),
              render: (_: unknown, r) => {
                const c = countOf(r);
                const d = stocktakeDiff({ expected: r.expected, counted: c });
                return d == null || d === 0 ? '—' : formatQty(d, r.uom);
              },
            },
          ]}
        />
        {!readOnly && (
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <Button danger disabled={!!busy} loading={busy === 'cancel_count_session'} onClick={cancelSession}>
              Cancelar contagem
            </Button>
            <Button type="primary" disabled={!!busy || stats.counted === 0} loading={busy === 'finalize_count_session'} onClick={finalize}>
              Finalizar e ajustar estoque
            </Button>
          </div>
        )}
      </Panel>
    </>
  );
}

function CreateModal({
  open,
  onClose,
  form,
  locations,
  onSubmit,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  form: ReturnType<typeof Form.useForm>[0];
  locations: { id: string; name: string }[];
  onSubmit: () => void | Promise<void>;
  busy: boolean;
}) {
  return (
    <Modal title="Nova contagem" open={open} onCancel={onClose} onOk={() => void onSubmit()} okText="Abrir sessão" confirmLoading={busy} destroyOnClose>
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item name="reference" label="Referência" rules={[{ required: true, message: 'Informe a referência' }]}>
          <Input maxLength={120} placeholder="Ex.: Inventário dezembro 2026" />
        </Form.Item>
        <Form.Item name="location_id" label="Local">
          <Select
            allowClear
            placeholder="Todos os locais"
            options={locations.map((l) => ({ value: l.id, label: l.name }))}
          />
        </Form.Item>
        <Form.Item name="category" label="Categoria">
          <Input maxLength={80} placeholder="Opcional — filtra itens" allowClear />
        </Form.Item>
        <Form.Item name="notes" label="Observações">
          <Input.TextArea maxLength={2000} rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  );
}