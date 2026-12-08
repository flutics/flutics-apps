import { useState } from 'react';
import { Button, Form, Select, Tag, Typography, theme } from 'antd';
import { LinkOutlined, PlusOutlined } from '@ant-design/icons';
import { action, query, toast, useQuery } from '@flutics/sdk';
import { Avatar, Field, FormDrawer, notifyChanged, openApp, openRecordTab, useOptions, useRun } from '../flutics-ui';
import type { InboxConversationRow, InboxParticipantRow } from '../flutics-ui';
import { ChannelIcon } from './ChannelIcon';
import { CHANNEL_LABEL } from '../utils/labels';

/**
 * Creates the Sales record and returns its id. The Sales contract returns no id, so the
 * new record is the one with this name that was not there before. `source_key` keeps a
 * second attempt from creating a duplicate.
 */
async function createInSales(find: () => Promise<{ rows: { id: string }[] }>, create: () => Promise<unknown>): Promise<string> {
  const before = new Set((await find()).rows.map((r) => r.id));
  await create();
  const fresh = (await find()).rows.filter((r) => !before.has(r.id));
  if (fresh.length !== 1) throw new Error('Criado em Vendas. Use "Vincular" para ligar o registro a esta conversa.');
  return fresh[0].id;
}

export function ContactDetails({ c }: { c: InboxConversationRow }) {
  const { token } = theme.useToken();
  const participant = useQuery<InboxParticipantRow>('participant_detail', { participant_id: c.participant_id });
  const p = participant.rows[0];
  const { runTask, busy } = useRun();
  const [linking, setLinking] = useState<'contact' | 'opportunity' | null>(null);
  const contacts = useOptions<{ id: string; full_name: string; email: string | null }>('sales_contacts', linking === 'contact' ? {} : null, (r) => ({
    value: r.id,
    label: r.email ? `${r.full_name} (${r.email})` : r.full_name,
  }));
  const accounts = useOptions<{ id: string; legal_name: string; trade_name: string | null }>('sales_accounts', linking === 'contact' ? {} : null, (r) => ({ value: r.id, label: r.trade_name || r.legal_name }));
  const opps = useOptions<{ id: string; title: string }>('sales_opportunities', linking === 'opportunity' ? {} : null, (r) => ({ value: r.id, label: r.title }));
  const link = (open: () => void, label: string) => <Typography.Link onClick={open}>{label}</Typography.Link>;

  const createContact = () =>
    runTask(
      'contact',
      async () => {
        const id = await createInSales(
          () => query('contacts_named', { name: c.participant_name }),
          () => action('sales.create_contact_v1', { full_name: c.participant_name, source_key: `inbox:participant:${c.participant_id}` }),
        );
        await action('link_sales_contact', { conversation_id: c.id, sales_contact_id: id });
      },
      'Contato vinculado',
    );
  const createOpportunity = () =>
    runTask(
      'opportunity',
      async () => {
        const title = `${c.participant_name} (${CHANNEL_LABEL[c.channel_kind]})`;
        const id = await createInSales(
          () => query('opportunities_titled', { name: title }),
          () =>
            action('sales.create_opportunity_v1', {
              title,
              source: 'inbox',
              source_key: `inbox:conversation:${c.id}`,
              ...(c.sales_contact_id ? { contact_id: c.sales_contact_id } : null),
              ...(c.sales_account_id ? { account_id: c.sales_account_id } : null),
            }),
        );
        await action('link_sales_opportunity', { conversation_id: c.id, sales_opportunity_id: id });
      },
      'Oportunidade vinculada',
    );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Avatar name={c.participant_name} size={44} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{c.participant_name}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary }}>
            <ChannelIcon kind={c.channel_kind} /> {c.participant_handle ?? CHANNEL_LABEL[c.channel_kind]}
          </div>
        </div>
      </div>
      <Field label="Contato em Vendas">{c.sales_contact_id ? link(() => openRecordTab('sales', 'contact', c.sales_contact_id!), c.sales_contact_name ?? 'Abrir contato') : '—'}</Field>
      <Field label="Empresa">{c.sales_account_id ? link(() => openRecordTab('sales', 'account', c.sales_account_id!), c.sales_account_name ?? 'Abrir empresa') : '—'}</Field>
      <Field label="Oportunidade">{c.sales_opportunity_id ? link(() => openApp('sales', '/pipeline'), c.sales_opportunity_title ?? 'Abrir no pipeline') : '—'}</Field>
      <Field label="Etiquetas">{c.tags.length ? c.tags.map((t) => <Tag key={t}>{t}</Tag>) : '—'}</Field>
      {p && <Field label="Id na plataforma">{p.external_id}</Field>}
      <div style={{ display: 'grid', gap: 8 }}>
        {!c.sales_contact_id && (
          <>
            <Button block type="primary" icon={<PlusOutlined />} loading={busy === 'contact'} disabled={!!busy} onClick={createContact}>
              Criar contato em Vendas
            </Button>
            <Button block icon={<LinkOutlined />} onClick={() => setLinking('contact')}>
              Vincular contato existente
            </Button>
          </>
        )}
        {!c.sales_opportunity_id && (
          <>
            <Button block icon={<PlusOutlined />} loading={busy === 'opportunity'} disabled={!!busy} onClick={createOpportunity}>
              Criar oportunidade
            </Button>
            <Button block icon={<LinkOutlined />} onClick={() => setLinking('opportunity')}>
              Vincular oportunidade
            </Button>
          </>
        )}
      </div>
      <FormDrawer<{ id: string; account_id?: string }>
        open={!!linking}
        title={linking === 'contact' ? 'Vincular contato' : 'Vincular oportunidade'}
        submitLabel="Vincular"
        onClose={() => setLinking(null)}
        onSubmit={async (v) => {
          await action(linking === 'contact' ? 'link_sales_contact' : 'link_sales_opportunity', {
            conversation_id: c.id,
            ...(linking === 'contact' ? { sales_contact_id: v.id, ...(v.account_id ? { sales_account_id: v.account_id } : null) } : { sales_opportunity_id: v.id }),
          });
          toast('Vínculo salvo');
          notifyChanged();
        }}
      >
        <Form.Item name="id" label={linking === 'contact' ? 'Contato' : 'Oportunidade'} rules={[{ required: true, message: 'Escolha uma opção' }]}>
          <Select showSearch optionFilterProp="label" loading={contacts.loading || opps.loading} options={linking === 'contact' ? contacts.options : opps.options} />
        </Form.Item>
        {linking === 'contact' && (
          <Form.Item name="account_id" label="Empresa">
            <Select allowClear showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
          </Form.Item>
        )}
      </FormDrawer>
    </div>
  );
}
