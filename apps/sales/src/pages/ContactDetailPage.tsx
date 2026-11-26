import { Button, Typography } from 'antd';
import { PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { FramePanel } from '../components/FramePanel';
import { Field, PageHeader, PageSkeleton, Panel } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatInstagram } from '../utils/labels';

const text = (v: unknown) => (v == null || v === '' ? '—' : String(v));

export function ContactDetailPage({ contactId }: { contactId: string }) {
  const mobile = useBreakpoint(767);
  const detail = useQuery<Record<string, unknown>>('contact_detail', { contact_id: contactId });
  const row = detail.rows[0];

  if (!row && detail.loading) return <PageSkeleton />;
  if (!row) return <Typography.Text type="danger">Contato não encontrado</Typography.Text>;

  return (
    <>
      <PageHeader
        back={{ to: '/contatos', label: 'Contatos' }}
        title={text(row.full_name)}
        subtitle={row.job_title ? String(row.job_title) : undefined}
        extra={
          <>
            <Button icon={<ScheduleOutlined />}>Nova atividade</Button>
            <Button type="primary" icon={<PlusOutlined />}>
              Vincular empresa
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          {/* account_contacts: the same person can hold different roles at several companies. */}
          <FramePanel
            title="Empresas"
            columns={[
              { title: 'Empresa', dataIndex: 'account_name' },
              { title: 'Papel', dataIndex: 'role' },
              { title: 'Principal', dataIndex: 'is_primary' },
            ]}
            empty="Nenhuma empresa vinculada."
          />
          <FramePanel
            title="Oportunidades"
            columns={[
              { title: 'Oportunidade', dataIndex: 'title' },
              { title: 'Empresa', dataIndex: 'account_name' },
              { title: 'Etapa', dataIndex: 'stage' },
              { title: 'Valor', dataIndex: 'value_minor', align: 'right' },
            ]}
            empty="Nenhuma oportunidade com este contato."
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
              { title: 'Canal', dataIndex: 'channel_kind' },
              { title: 'Status', dataIndex: 'status' },
              { title: 'Última mensagem', dataIndex: 'last_inbound_at' },
            ]}
            empty="Nenhuma conversa vinculada."
          />
        </div>
        <Panel title="Dados" style={{ order: mobile ? -1 : 0 }}>
          <div style={{ display: 'grid', gap: 14 }}>
            <Field label="E-mail">{text(row.email)}</Field>
            <Field label="Telefone">{text(row.phone)}</Field>
            <Field label="WhatsApp">{text(row.whatsapp)}</Field>
            <Field label="Instagram">{formatInstagram(row.instagram_handle as string | null)}</Field>
            <Field label="Facebook">{text(row.facebook_id)}</Field>
            <Field label="Aceita marketing">{row.marketing_opt_in == null ? '—' : row.marketing_opt_in ? 'Sim' : 'Não'}</Field>
            <Field label="Responsável">{text(row.owner_name)}</Field>
          </div>
        </Panel>
      </div>
    </>
  );
}
