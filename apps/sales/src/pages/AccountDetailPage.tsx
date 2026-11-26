import { Button, Typography } from 'antd';
import { PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { FramePanel } from '../components/FramePanel';
import { Field, PageHeader, PageSkeleton, Panel, Pill, type Tone } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';

const STATUS_TONE: Record<string, Tone> = { active: 'success', prospect: 'info', inactive: 'neutral' };

const text = (v: unknown) => (v == null || v === '' ? '—' : String(v));

export function AccountDetailPage({ accountId }: { accountId: string }) {
  const mobile = useBreakpoint(767);
  const detail = useQuery<Record<string, unknown>>('account_detail', { account_id: accountId });
  const row = detail.rows[0];

  if (!row && detail.loading) return <PageSkeleton />;
  if (!row) return <Typography.Text type="danger">Empresa não encontrada</Typography.Text>;

  const status = String(row.status ?? '');
  return (
    <>
      <PageHeader
        back={{ to: '/empresas', label: 'Empresas' }}
        title={text(row.trade_name ?? row.legal_name)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pill tone={STATUS_TONE[status] ?? 'neutral'}>{ACCOUNT_STATUS_LABEL[status] ?? text(status)}</Pill>
            {text(row.legal_name)}
          </span>
        }
        extra={
          <>
            <Button icon={<ScheduleOutlined />}>Nova atividade</Button>
            <Button type="primary" icon={<PlusOutlined />}>
              Nova oportunidade
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <FramePanel
            title="Oportunidades"
            columns={[
              { title: 'Oportunidade', dataIndex: 'title' },
              { title: 'Etapa', dataIndex: 'stage' },
              { title: 'Valor', dataIndex: 'value_minor', align: 'right' },
              { title: 'Fechamento previsto', dataIndex: 'expected_close' },
            ]}
            empty="Nenhuma oportunidade com esta empresa."
          />
          <FramePanel
            title="Pedidos"
            columns={[
              { title: 'Pedido', dataIndex: 'number' },
              { title: 'Status', dataIndex: 'status' },
              { title: 'Entrega prometida', dataIndex: 'promised_date' },
              { title: 'Total', dataIndex: 'total_minor', align: 'right' },
            ]}
            empty="Nenhum pedido desta empresa."
          />
          <FramePanel
            title="Atividades"
            columns={[
              { title: 'Tipo', dataIndex: 'kind' },
              { title: 'Assunto', dataIndex: 'subject' },
              { title: 'Prazo', dataIndex: 'due_at' },
              { title: 'Responsável', dataIndex: 'owner_name' },
            ]}
            empty="Nenhuma atividade registrada."
          />
          <FramePanel
            title="Conversas no Inbox"
            columns={[
              { title: 'Contato', dataIndex: 'participant_name' },
              { title: 'Canal', dataIndex: 'channel_kind' },
              { title: 'Status', dataIndex: 'status' },
              { title: 'Última mensagem', dataIndex: 'last_inbound_at' },
            ]}
            empty="Nenhuma conversa vinculada."
          />
        </div>
        <div style={{ display: 'grid', gap: 16, minWidth: 0, order: mobile ? -1 : 0 }}>
          <Panel title="Dados">
            <div style={{ display: 'grid', gap: 14 }}>
              <Field label="Razão social">{text(row.legal_name)}</Field>
              <Field label="Documento">{row.tax_id ? `${String(row.tax_id_type ?? '').toUpperCase()} ${String(row.tax_id)}` : '—'}</Field>
              <Field label="Segmento">{SEGMENT_LABEL[String(row.segment)] ?? text(row.segment)}</Field>
              <Field label="Condições de pagamento">{text(row.payment_terms)}</Field>
              <Field label="Responsável">{text(row.owner_name)}</Field>
            </div>
          </Panel>
          <FramePanel
            title="Contatos"
            columns={[
              { title: 'Nome', dataIndex: 'contact_name' },
              { title: 'Papel', dataIndex: 'role' },
            ]}
            empty="Nenhum contato vinculado."
          />
          <FramePanel
            title="Endereços"
            columns={[
              { title: 'Tipo', dataIndex: 'kind' },
              { title: 'Cidade', dataIndex: 'city' },
            ]}
            empty="Nenhum endereço cadastrado."
          />
        </div>
      </div>
    </>
  );
}
