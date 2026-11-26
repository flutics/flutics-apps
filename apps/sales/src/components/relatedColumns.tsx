import { Typography, theme } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Link } from '@flutics/sdk';
import type { InboxConversationRow, SalesAccountContactRow, SalesActivityRow, SalesPipelineOppRow } from '../flutics-ui';
import { Pill, tabular } from './ui';
import { ActivityKind } from './ActivityKind';
import { ChannelIcon } from './ChannelIcon';
import { isOverdue } from '../domain/activities';
import { formatMinor } from '../utils/formatMoney';
import {
  CONTACT_ROLE_LABEL,
  CONVERSATION_STATUS_LABEL,
  PIPELINE_STAGE_LABEL,
  PIPELINE_STAGE_TONE,
  SLA_LABEL,
  formatDatePt,
  formatDateTimeShort,
} from '../utils/labels';

/** Inbox lives in its own app; shell URL convention as in billing salesLinks. */
export const inboxConversationHref = (id: string) => `/inbox#/conversas/${id}`;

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
  return [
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

export const conversationColumns: ColumnsType<InboxConversationRow> = [
  {
    title: 'Conversa',
    dataIndex: 'participant_name',
    render: (v: string, r) => (
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <ChannelIcon kind={r.channel_kind} />
        <Typography.Link href={inboxConversationHref(r.id)}>{r.participant_handle ?? v}</Typography.Link>
      </span>
    ),
  },
  { title: 'Última mensagem', dataIndex: 'preview', ellipsis: true, render: (v: string | null) => v ?? '—' },
  { title: 'Status', dataIndex: 'status', render: (v: string) => CONVERSATION_STATUS_LABEL[v] ?? v },
  {
    title: 'Prazo',
    dataIndex: 'sla_state',
    render: (v: string, r) => (r.first_unanswered_at ? <Pill tone={SLA_LABEL[v]?.tone}>{SLA_LABEL[v]?.label ?? v}</Pill> : '—'),
  },
];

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
