import { useState } from 'react';
import { Button, Form, Input, InputNumber, Popconfirm, Segmented, Select, Table, theme } from 'antd';
import { DownloadOutlined, PlusOutlined, RocketOutlined } from '@ant-design/icons';
import { action, navigateApp, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, blankToNull, friendlyError, notifyChanged, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { SOURCE_LABEL, options } from '../utils/labels';
import { exportCsv } from '../utils/exportCsv';
import { fromMinor } from '../flutics-ui';
import { STATUS_LABEL, STATUS_TONE, type Lead, type LeadStatus } from './leadsMeta';

type Filter = 'active' | LeadStatus;
const ACTIVE: LeadStatus[] = ['new', 'contacted', 'qualified'];

export function LeadsPage() {
  const { token } = theme.useToken();
  const result = useQuery<Lead>('leads_list', { limit: 500 });
  useRefetchOnChange(result);
  const leads = result.rows;
  const [filter, setFilter] = useState<Filter>('active');
  const [creating, setCreating] = useState(false);

  // One action at a time, keyed by lead: a double click cannot run it twice.
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, fn: () => Promise<unknown>, message: string) => {
    if (busy) return;
    setBusy(id);
    try {
      await fn();
      toast(message);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged(); // also after a failure: the write may have landed before the response was lost
    }
  };
  const setStatus = (id: string, status: LeadStatus) => run(id, () => action('set_lead_status', { id, status }), 'Lead atualizado');
  const convert = (id: string) =>
    run(id, async () => {
      await action('convert_lead', { id });
      navigateApp('/pipeline');
    }, 'Lead convertido em oportunidade');
  const active = leads.filter((l) => ACTIVE.includes(l.status));
  const converted = leads.filter((l) => l.status === 'converted').length;
  const closed = leads.filter((l) => l.status === 'converted' || l.status === 'discarded').length;
  const rows = [...(filter === 'active' ? active : leads.filter((l) => l.status === filter))].sort((a, b) => b.score - a.score);
  const filtered = leads.length > 0; // some leads exist, just not in this segment

  const fallback = queryFallback(result, 'Leads');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Leads"
        subtitle="Contatos que ainda não são oportunidade. Qualifique e converta em empresa, contato e negócio."
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() =>
                void exportCsv(
                  'leads.csv',
                  ['Empresa', 'Interesse', 'Origem', 'Situação', 'Nota', 'Valor estimado', 'Próximo passo'],
                  rows.map((r) => [r.company, r.interest, SOURCE_LABEL[r.source] ?? r.source, STATUS_LABEL[r.status], r.score, fromMinor(r.est_value_minor), r.next_step]),
                )
              }
            >
              Exportar CSV
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Novo lead
            </Button>
          </>
        }
      />
      <NewLeadDrawer open={creating} onClose={() => setCreating(false)} />
      <MetricStrip
        compact
        items={[
          { label: 'Leads ativos', value: String(active.length) },
          { label: 'Valor estimado', value: formatMinor(active.reduce((s, l) => s + Number(l.est_value_minor), 0)) },
          { label: 'Novos sem contato', value: String(leads.filter((l) => l.status === 'new').length), emphasize: leads.some((l) => l.status === 'new') ? 'warning' : 'default' },
          { label: 'Taxa de conversão', value: `${closed ? Math.round((converted / closed) * 100) : 0}%`, emphasize: 'success' },
        ]}
      />
      <div style={{ margin: '16px 0', overflowX: 'auto' }}>
        <Segmented
          aria-label="Filtrar leads"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          style={{ display: 'inline-flex', flexShrink: 0 }}
          options={[
            { value: 'active', label: `Ativos · ${active.length}` },
            { value: 'new', label: 'Novos' },
            { value: 'contacted', label: 'Em contato' },
            { value: 'qualified', label: 'Qualificados' },
            { value: 'converted', label: 'Convertidos' },
            { value: 'discarded', label: 'Descartados' },
          ]}
        />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!rows.length && !result.loading ? (
          filtered ? (
            <EmptyState icon={<RocketOutlined />} title="Nenhum lead nesta situação" description="Escolha outra situação ou cadastre um lead." action={filter === 'active' ? { label: 'Novo lead', onClick: () => setCreating(true) } : { label: 'Ver ativos', onClick: () => setFilter('active') }} />
          ) : (
            <EmptyState
              icon={<RocketOutlined />}
              title="Nenhum lead"
              description="Leads do site, do Inbox e de indicações aparecem aqui até virarem oportunidade."
              action={{ label: 'Novo lead', onClick: () => setCreating(true) }}
            />
          )
        ) : (
        <Table<Lead>
          loading={result.loading}
          size="middle"
          pagination={false}
          rowKey="id"
          dataSource={rows}
          scroll={{ x: 900 }}
          columns={[
            { title: 'Empresa', dataIndex: 'company', render: (c: string, r) => (<><div style={{ fontWeight: 600 }}>{c}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.contact_role}</div></>) },
            { title: 'Interesse', dataIndex: 'interest', width: 280 },
            { title: 'Origem', dataIndex: 'source', render: (s: string) => SOURCE_LABEL[s] ?? s },
            { title: 'Situação', dataIndex: 'status', render: (s: LeadStatus) => <Pill tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Pill> },
            { title: 'Nota', dataIndex: 'score', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Valor estimado', dataIndex: 'est_value_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            { title: 'Próximo passo', dataIndex: 'next_step' },
            {
              title: 'Ação',
              key: 'act',
              align: 'right',
              render: (_: unknown, r) => {
                if (r.status === 'discarded') return <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => setStatus(r.id, 'new')} aria-label={`Reabrir ${r.company}`}>Reabrir</Button>;
                if (r.status === 'converted') return <span style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.received_days_ago} dias atrás</span>;
                return (
                  <span style={{ display: 'inline-flex', gap: 8 }}>
                    {r.status === 'new' && <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => setStatus(r.id, 'contacted')} aria-label={`Marcar ${r.company} como em contato`}>Em contato</Button>}
                    {r.status === 'contacted' && <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => setStatus(r.id, 'qualified')} aria-label={`Qualificar ${r.company}`}>Qualificar</Button>}
                    {r.status === 'qualified' && (
                      <Popconfirm title="Criar empresa, contato e oportunidade?" okText="Converter" cancelText="Voltar" onConfirm={() => convert(r.id)}>
                        <Button size="small" type="primary" loading={busy === r.id} disabled={!!busy} aria-label={`Converter ${r.company}`}>Converter</Button>
                      </Popconfirm>
                    )}
                    <Popconfirm title="Descartar este lead?" okText="Descartar" okButtonProps={{ danger: true }} cancelText="Voltar" onConfirm={() => setStatus(r.id, 'discarded')}>
                      <Button size="small" type="text" danger loading={busy === r.id} disabled={!!busy} aria-label={`Descartar ${r.company}`}>Descartar</Button>
                    </Popconfirm>
                  </span>
                );
              },
            },
          ]}
        />
        )}
      </Panel>
    </>
  );
}

function NewLeadDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <FormDrawer<Record<string, unknown>>
      open={open}
      onClose={onClose}
      title="Novo lead"
      submitLabel="Criar lead"
      initialValues={{ source: 'other', est_value_minor: 0, score: 50 }}
      onSubmit={async (v, id) => {
        await action('save_lead', { id, ...blankToNull(v), est_value_minor: Number(v.est_value_minor ?? 0) });
        toast('Lead criado');
        notifyChanged();
      }}
    >
      <Form.Item name="company" label="Empresa" rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="contact_name" label="Contato">
        <Input maxLength={200} />
      </Form.Item>
      <Form.Item name="contact_role" label="Cargo">
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item name="email" label="E-mail" rules={[{ type: 'email', message: 'E-mail inválido' }]}>
        <Input maxLength={320} />
      </Form.Item>
      <Form.Item name="phone" label="Telefone">
        <Input maxLength={40} />
      </Form.Item>
      <Form.Item name="source" label="Origem">
        <Select options={options(SOURCE_LABEL)} />
      </Form.Item>
      <Form.Item name="interest" label="Interesse">
        <Input.TextArea maxLength={400} rows={2} />
      </Form.Item>
      <Form.Item name="est_value_minor" label="Valor estimado">
        <MoneyInput />
      </Form.Item>
      <Form.Item name="score" label="Nota">
        <InputNumber min={0} max={100} precision={0} style={{ width: '100%' }} />
      </Form.Item>
    </FormDrawer>
  );
}
