import { useState } from 'react';
import { Button, Popconfirm, Segmented, Table, theme } from 'antd';
import { RocketOutlined } from '@ant-design/icons';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { SOURCE_LABEL } from '../utils/labels';
import { DEMO_LEADS, STATUS_LABEL, STATUS_TONE, type Lead, type LeadStatus } from './leadsDemo';

type Filter = 'active' | LeadStatus;
const ACTIVE: LeadStatus[] = ['new', 'contacted', 'qualified'];

export function LeadsPage() {
  const { token } = theme.useToken();
  const [leads, setLeads] = useState(DEMO_LEADS);
  const [filter, setFilter] = useState<Filter>('active');

  const setStatus = (id: string, status: LeadStatus) => setLeads((all) => all.map((l) => (l.id === id ? { ...l, status } : l)));
  const active = leads.filter((l) => ACTIVE.includes(l.status));
  const converted = leads.filter((l) => l.status === 'converted').length;
  const closed = leads.filter((l) => l.status === 'converted' || l.status === 'discarded').length;
  const rows = [...(filter === 'active' ? active : leads.filter((l) => l.status === filter))].sort((a, b) => b.score - a.score);

  return (
    <>
      <PageHeader title="Leads" subtitle="Contatos que ainda não são oportunidade. Qualifique e converta em empresa, contato e negócio." />
      <MetricStrip
        items={[
          { label: 'Leads ativos', value: String(active.length) },
          { label: 'Valor estimado', value: formatMinor(active.reduce((s, l) => s + l.est_value_minor, 0)) },
          { label: 'Novos sem contato', value: String(leads.filter((l) => l.status === 'new').length), emphasize: leads.some((l) => l.status === 'new') ? 'warning' : 'default' },
          { label: 'Taxa de conversão', value: `${closed ? Math.round((converted / closed) * 100) : 0}%`, emphasize: 'success' },
        ]}
      />
      <div style={{ margin: '16px 0' }}>
        <Segmented
          aria-label="Filtrar leads"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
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
        <Table<Lead>
          size="middle"
          pagination={false}
          rowKey="id"
          dataSource={rows}
          scroll={{ x: 900 }}
          locale={{ emptyText: <EmptyState icon={<RocketOutlined />} title="Nenhum lead aqui" description="Leads do site, do Inbox e de indicações aparecem aqui até virarem oportunidade." /> }}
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
                if (r.status === 'converted' || r.status === 'discarded') return <span style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.received_days_ago} dias atrás</span>;
                return (
                  <span style={{ display: 'inline-flex', gap: 8 }}>
                    {r.status === 'new' && <Button size="small" onClick={() => setStatus(r.id, 'contacted')} aria-label={`Marcar ${r.company} como em contato`}>Em contato</Button>}
                    {r.status === 'contacted' && <Button size="small" onClick={() => setStatus(r.id, 'qualified')} aria-label={`Qualificar ${r.company}`}>Qualificar</Button>}
                    {r.status === 'qualified' && (
                      <Popconfirm title="Criar empresa, contato e oportunidade?" okText="Converter" cancelText="Voltar" onConfirm={() => setStatus(r.id, 'converted')}>
                        <Button size="small" type="primary" aria-label={`Converter ${r.company}`}>Converter</Button>
                      </Popconfirm>
                    )}
                    <Popconfirm title="Descartar este lead?" okText="Descartar" okButtonProps={{ danger: true }} cancelText="Voltar" onConfirm={() => setStatus(r.id, 'discarded')}>
                      <Button size="small" type="text" danger aria-label={`Descartar ${r.company}`}>Descartar</Button>
                    </Popconfirm>
                  </span>
                );
              },
            },
          ]}
        />
      </Panel>
    </>
  );
}
