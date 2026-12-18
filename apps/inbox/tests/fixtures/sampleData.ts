/** Lumina Bronze Iluminação — fictional Inbox demo data. Screenshots freeze the clock at NOW. */
import type {
  InboxCannedReplyRow,
  InboxChannelRow,
  InboxConversationRow,
  InboxMessageRow,
  InboxParticipantRow,
  InboxSettingsRow,
} from '../../src/flutics-ui';

export const NOW = '2026-11-26T15:00:00-03:00';

// Sales ids (sales.contacts / accounts / opportunities) so cross-app links match the Sales fixtures.
const SALES = {
  beatriz: 'f1000000-0000-4000-8000-000000000004',
  casaIpe: 'c1000000-0000-4000-8000-000000000003',
  mezanino: 'a2000000-0000-4000-8000-000000000003',
  lucas: 'f1000000-0000-4000-8000-000000000002',
  figueira: 'c1000000-0000-4000-8000-000000000006',
  balizadores: 'a2000000-0000-4000-8000-000000000011',
  vereda: 'c1000000-0000-4000-8000-000000000002',
  arandelas: 'a2000000-0000-4000-8000-000000000010',
  renata: 'f1000000-0000-4000-8000-000000000001',
  hotel: 'c1000000-0000-4000-8000-000000000001',
  lobby: 'a2000000-0000-4000-8000-000000000001',
};

const CV = (n: number) => `9c000000-0000-4000-8000-00000000000${n}`;
export const CONVERSATION_ID = CV(1);

const channels: InboxChannelRow[] = [
  { id: 'ch-ig', kind: 'instagram', name: '@luminabronze', external_account_id: '17841400000000001', secret_name: 'inbox/instagram-luminabronze', status: 'active', last_event_at: '2026-11-26T14:52:00-03:00' },
  { id: 'ch-fb', kind: 'facebook', name: 'Lumina Bronze Iluminação', external_account_id: '102030405060708', secret_name: 'inbox/facebook-pagina', status: 'active', last_event_at: '2026-11-26T14:31:00-03:00' },
  { id: 'ch-wa', kind: 'whatsapp', name: '+55 54 3286-0000', external_account_id: '5554932860000', secret_name: 'inbox/whatsapp-comercial', status: 'error', last_event_at: '2026-11-25T18:10:00-03:00' },
];

const participants: InboxParticipantRow[] = [
  { id: 'pa-1', channel_id: 'ch-ig', external_id: '17841455500000001', handle: '@contato.interiores', display_name: 'Casa Ipê Interiores', avatar_url: null, sales_contact_id: SALES.beatriz, sales_account_id: SALES.casaIpe },
  { id: 'pa-2', channel_id: 'ch-ig', external_id: '17841455500000002', handle: '@contato.decor', display_name: 'Decoração Residencial SC', avatar_url: null, sales_contact_id: null, sales_account_id: null },
  { id: 'pa-3', channel_id: 'ch-ig', external_id: '17841455500000003', handle: '@contato.vendas', display_name: 'Cliente Curitiba', avatar_url: null, sales_contact_id: null, sales_account_id: null },
  { id: 'pa-4', channel_id: 'ch-fb', external_id: '6011223344556677', handle: null, display_name: 'Restaurante Figueira Velha', avatar_url: null, sales_contact_id: SALES.lucas, sales_account_id: SALES.figueira },
  { id: 'pa-5', channel_id: 'ch-fb', external_id: '6011223344556688', handle: null, display_name: 'Revenda SC Interior', avatar_url: null, sales_contact_id: null, sales_account_id: null },
  { id: 'pa-7', channel_id: 'ch-ig', external_id: '17841455500000007', handle: '@contato.arq', display_name: 'Studio Vereda', avatar_url: null, sales_contact_id: SALES.lucas, sales_account_id: SALES.vereda },
  { id: 'pa-6', channel_id: 'ch-ig', external_id: '17841455500000006', handle: '@contato.compras', display_name: 'Compras · Hotel Serra Azul', avatar_url: null, sales_contact_id: SALES.renata, sales_account_id: SALES.hotel },
];

const base = { tags: [] as string[], post_ref: null, sales_contact_id: null, sales_account_id: null, sales_opportunity_id: null, sales_contact_name: null, sales_account_name: null, sales_opportunity_title: null };

const conversations: InboxConversationRow[] = [
  { ...base, id: CV(1), channel_id: 'ch-ig', channel_kind: 'instagram', participant_id: 'pa-1', participant_name: 'Casa Ipê Interiores', participant_handle: '@contato.interiores', kind: 'dm', status: 'open', assignee_name: 'Atendente Lumina', priority: 'high', last_inbound_at: '2026-11-26T13:15:00-03:00', last_outbound_at: '2026-11-25T17:48:00-03:00', first_unanswered_at: '2026-11-26T13:15:00-03:00', sla_due_at: '2026-11-26T15:15:00-03:00', sla_state: 'warning', reply_window_ends_at: '2026-11-27T13:15:00-03:00', tags: ['orçamento', 'mezanino'], preview: 'Consegue me mandar o orçamento revisado do mezanino hoje?', sales_contact_id: SALES.beatriz, sales_account_id: SALES.casaIpe, sales_opportunity_id: SALES.mezanino, sales_contact_name: 'Casa Ipê Interiores', sales_account_name: 'Casa Ipê Interiores', sales_opportunity_title: 'Mezanino · pendentes Aurora' },
  { ...base, id: CV(2), channel_id: 'ch-ig', channel_kind: 'instagram', participant_id: 'pa-2', participant_name: 'Decoração Residencial SC', participant_handle: '@contato.decor', kind: 'dm', status: 'open', assignee_name: null, priority: 'normal', last_inbound_at: '2026-11-26T12:10:00-03:00', last_outbound_at: null, first_unanswered_at: '2026-11-26T12:10:00-03:00', sla_due_at: '2026-11-26T14:10:00-03:00', sla_state: 'breached', reply_window_ends_at: '2026-11-27T12:10:00-03:00', preview: 'Vocês fazem pendente sob medida? Tenho um pé-direito de 6 m.' },
  { ...base, id: CV(3), channel_id: 'ch-ig', channel_kind: 'instagram', participant_id: 'pa-3', participant_name: 'Cliente Curitiba', participant_handle: '@contato.vendas', kind: 'comment_thread', status: 'open', assignee_name: null, priority: 'normal', last_inbound_at: '2026-11-26T14:40:00-03:00', last_outbound_at: null, first_unanswered_at: '2026-11-26T14:40:00-03:00', sla_due_at: '2026-11-26T16:40:00-03:00', sla_state: 'ok', reply_window_ends_at: null, post_ref: 'Publicação · Pendente Aurora Ø40 em bronze escovado', preview: 'Qual o valor desse pendente? Entregam em Curitiba?' },
  { ...base, id: CV(5), channel_id: 'ch-fb', channel_kind: 'facebook', participant_id: 'pa-5', participant_name: 'Revenda SC Interior', participant_handle: null, kind: 'comment_thread', status: 'open', assignee_name: 'Atendente 2', priority: 'normal', last_inbound_at: '2026-11-26T10:30:00-03:00', last_outbound_at: null, first_unanswered_at: '2026-11-26T10:30:00-03:00', sla_due_at: '2026-11-26T12:30:00-03:00', sla_state: 'breached', reply_window_ends_at: null, post_ref: 'Publicação · Linha Duna para varejo', preview: 'Vocês vendem para revenda no interior de SC?' },
  { ...base, id: CV(4), channel_id: 'ch-fb', channel_kind: 'facebook', participant_id: 'pa-4', participant_name: 'Restaurante Figueira Velha', participant_handle: null, kind: 'dm', status: 'pending', assignee_name: 'Atendente 3', priority: 'normal', last_inbound_at: '2026-11-24T16:00:00-03:00', last_outbound_at: '2026-11-26T11:05:00-03:00', first_unanswered_at: null, sla_due_at: null, sla_state: 'ok', reply_window_ends_at: '2026-11-25T16:00:00-03:00', preview: 'Vou alinhar com o restaurante e te retorno.', sales_contact_id: SALES.lucas, sales_account_id: SALES.figueira, sales_opportunity_id: SALES.balizadores, sales_contact_name: 'Restaurante Figueira Velha', sales_account_name: 'Restaurante Figueira Velha', sales_opportunity_title: 'Reposição de balizadores' },
  { ...base, id: CV(7), channel_id: 'ch-ig', channel_kind: 'instagram', participant_id: 'pa-7', participant_name: 'Studio Vereda', participant_handle: '@contato.arq', kind: 'dm', status: 'open', assignee_name: 'Atendente 2', priority: 'normal', last_inbound_at: '2026-11-25T11:20:00-03:00', last_outbound_at: null, first_unanswered_at: '2026-11-25T11:20:00-03:00', sla_due_at: '2026-11-25T13:20:00-03:00', sla_state: 'breached', reply_window_ends_at: '2026-11-26T11:20:00-03:00', preview: 'Vocês têm arandela para área externa coberta?', sales_contact_id: SALES.lucas, sales_account_id: SALES.vereda, sales_opportunity_id: SALES.arandelas, sales_contact_name: 'Studio Vereda', sales_account_name: 'Studio Vereda', sales_opportunity_title: 'Arandelas para varanda' },
  { ...base, id: CV(6), channel_id: 'ch-ig', channel_kind: 'instagram', participant_id: 'pa-6', participant_name: 'Compras · Hotel Serra Azul', participant_handle: '@contato.compras', kind: 'dm', status: 'closed', assignee_name: 'Atendente Lumina', priority: 'normal', last_inbound_at: '2026-11-25T09:12:00-03:00', last_outbound_at: '2026-11-25T09:20:00-03:00', first_unanswered_at: null, sla_due_at: null, sla_state: 'ok', reply_window_ends_at: '2026-11-26T09:12:00-03:00', preview: 'Perfeito, obrigada! Aguardo a nota.', sales_contact_id: SALES.renata, sales_account_id: SALES.hotel, sales_opportunity_id: SALES.lobby, sales_contact_name: 'Compras · Hotel Serra Azul', sales_account_name: 'Hotel Serra Azul', sales_opportunity_title: 'Lobby e restaurante' },
];

const USERS: Record<string, string> = { 'Atendente Lumina': 'u-ops-1' };
const msg = (id: string, conversation_id: string, direction: InboxMessageRow['direction'], body: string, sent_at: string, author_name: string | null, delivery_status: InboxMessageRow['delivery_status'], drafted_by_agent = false): InboxMessageRow => ({
  id,
  conversation_id,
  direction,
  source_key: direction === 'inbound' ? `meta:${id}` : `flutics:${id}`,
  body,
  attachments: [],
  sent_at,
  author: direction === 'inbound' ? null : (author_name && USERS[author_name]) ?? null,
  author_name,
  delivery_status,
  drafted_by_agent,
  approved_by: null,
});

const messages: InboxMessageRow[] = [
  msg('m1', CV(1), 'inbound', 'Oi! Vi o projeto do mezanino com os pendentes Aurora. Vocês conseguem fazer 8 peças em bronze escovado?', '2026-11-25T10:02:00-03:00', 'Casa Ipê Interiores', 'received'),
  msg('m2', CV(1), 'outbound', 'Olá! Conseguimos, sim. Envio o orçamento ainda hoje.', '2026-11-25T10:30:00-03:00', 'Atendente Lumina', 'sent'),
  msg('m3', CV(1), 'outbound', 'Orçamento OR-26-0090 enviado por e-mail. Prazo de produção: 25 dias úteis.', '2026-11-25T17:48:00-03:00', 'Atendente Lumina', 'sent'),
  msg('m4', CV(1), 'note', 'Cliente quer trocar 2 peças por Ø30. Revisar o orçamento antes de responder.', '2026-11-26T09:10:00-03:00', 'Atendente Lumina', 'received'),
  msg('m5', CV(1), 'inbound', 'Consegue me mandar o orçamento revisado do mezanino hoje? Preciso apresentar amanhã cedo.', '2026-11-26T13:15:00-03:00', 'Casa Ipê Interiores', 'received'),
  msg('m6', CV(1), 'outbound', 'Olá! Estou revisando com 6 peças Ø40 e 2 Ø30. Te envio até as 17h.', '2026-11-26T14:58:00-03:00', null, 'draft', true),
  msg('m8', CV(7), 'inbound', 'Vocês têm arandela para área externa coberta?', '2026-11-25T11:20:00-03:00', 'Studio Vereda', 'received'),
  msg('m7', CV(3), 'inbound', 'Qual o valor desse pendente? Entregam em Curitiba?', '2026-11-26T14:40:00-03:00', 'Cliente Curitiba', 'received'),
];

const canned_replies: InboxCannedReplyRow[] = [
  { id: 'cr-1', title: 'Prazo de produção', body: 'Nosso prazo de produção é de 20 a 25 dias úteis após a aprovação do orçamento.', channel_kinds: ['instagram', 'facebook', 'whatsapp'], active: true },
  { id: 'cr-2', title: 'Catálogo 2026', body: 'Aqui está o catálogo 2026 com toda a linha em bronze. Qual ambiente você está iluminando?', channel_kinds: ['instagram', 'whatsapp'], active: true },
  { id: 'cr-3', title: 'Peças sob medida', body: 'Fazemos peças sob medida. Pode me passar as medidas do ambiente e o pé-direito?', channel_kinds: ['instagram', 'facebook'], active: true },
  { id: 'cr-4', title: 'Revenda', body: 'Para revenda, nosso time comercial entra em contato em até 1 dia útil.', channel_kinds: ['facebook'], active: false },
];

const settings: InboxSettingsRow[] = [
  { first_response_sla_min: 120, warning_at_pct: 75, business_hours: 'Seg a sex, 8h às 18h', notify_group: 'atendimento', auto_assign: 'round_robin' },
];

// conversation_detail returns the broker ids the composer needs to send a DM.
const withBrokerIds = conversations.map((c) => ({
  ...c,
  channel_external_account_id: channels.find((ch) => ch.id === c.channel_id)?.external_account_id ?? null,
  participant_external_id: participants.find((p) => p.id === c.participant_id)?.external_id ?? null,
}));

export const SAMPLE = { channels, participants, conversations: withBrokerIds, messages, canned_replies, settings };
