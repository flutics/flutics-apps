import { Checkbox, theme } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Link } from '@flutics/sdk';
import { useRun } from '../flutics-ui';
import type { SalesAccountContactRow, SalesActivityRow, SalesPipelineOppRow } from '../flutics-ui';
import { Pill, tabular } from './ui';
import { ActivityKind } from './ActivityKind';
import { isOverdue } from '../domain/activities';
import { formatMinor } from '../utils/formatMoney';
import {
  CONTACT_ROLE_LABEL,
  PIPELINE_STAGE_LABEL,
  PIPELINE_STAGE_TONE,
  formatDatePt,
  formatDateTimeShort,
} from '../utils/labels';

export const opportunityColumns = (withAccount: boolean): ColumnsType<SalesPipelineOppRow> => [
  { title: 'Oportunidade', dataIndex: 'title', ellipsis: true, render: (v: string) => <strong style={{ fontWeight: 550 }}>{v}</strong> },
  ...(withAccount ? [{ title: 'Empresa', dataIndex: 'account_name', render: (v: string | null) => v ?? '—' }] : []),
  { title: 'Etapa', dataIndex: 'stage', render: (v: string) => <Pill tone={PIPELINE_STAGE_TONE[v]}>{PIPELINE_STAGE_LABEL[v] ?? v}</Pill> },
  {
    title: 'Valor',
    dataIndex: 'value_minor',
    align: 'right',
    render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span>,
  },
  { title: 'Fechamento previsto', dataIndex: 'expected_close', render: (v: string | null) => formatDatePt(v) },
];

export function useActivityColumns(withAccount: boolean): ColumnsType<SalesActivityRow> {
  const { token } = theme.useToken();
  const { run, busy } = useRun();
  return [
    {
      title: 'Feita',
      key: 'done',
      width: 64,
      render: (_, r) => (
        <Checkbox
          aria-label={r.done_at ? `Reabrir ${r.subject}` : `Concluir ${r.subject}`}
          checked={!!r.done_at}
          disabled={!!busy}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) =>
            run('set_activity_done', { id: r.id, done_at: e.target.checked ? new Date().toISOString() : null }, e.target.checked ? 'Atividade concluída' : 'Atividade reaberta')
          }
        />
      ),
    },
    { title: 'Tipo', dataIndex: 'kind', render: (v: string) => <ActivityKind kind={v} /> },
    { title: 'Assunto', dataIndex: 'subject', ellipsis: true },
    ...(withAccount ? [{ title: 'Empresa', dataIndex: 'account_name', render: (v: string | null) => v ?? '—' }] : []),
    {
      title: 'Prazo',
      dataIndex: 'due_at',
      render: (v: string | null, r) =>
        r.done_at ? (
          <span style={{ color: token.colorTextTertiary }}>Concluída {formatDateTimeShort(r.done_at)}</span>
        ) : (
          <span style={{ color: isOverdue(r) ? token.colorError : undefined }}>{formatDateTimeShort(v)}</span>
        ),
    },
    { title: 'Responsável', dataIndex: 'owner_name', render: (v: string | null) => v ?? '—' },
  ];
}

export const accountContactKey = (r: SalesAccountContactRow) => `${r.account_id}:${r.contact_id}`;

export const roleColumns = (side: 'account' | 'contact'): ColumnsType<SalesAccountContactRow> => [
  side === 'account'
    ? { title: 'Empresa', dataIndex: 'account_name', render: (v: string, r) => <Link to={`/empresas/${r.account_id}`}>{v}</Link> }
    : { title: 'Nome', dataIndex: 'contact_name', render: (v: string, r) => <Link to={`/contatos/${r.contact_id}`}>{v}</Link> },
  {
    title: 'Papel',
    dataIndex: 'role',
    render: (v: string, r) => (
      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', whiteSpace: 'nowrap' }}>
        {CONTACT_ROLE_LABEL[v] ?? v}
        {r.is_primary && <Pill tone="primary" dot={false}>Principal</Pill>}
      </span>
    ),
  },
];
