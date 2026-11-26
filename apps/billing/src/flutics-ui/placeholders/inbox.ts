/** Inbox query row shapes (inbox tables in the v1 data model); *_name fields are joined display columns. */

export type InboxChannelKind = 'instagram' | 'facebook' | 'whatsapp';

export type InboxChannelRow = {
  id: string;
  kind: InboxChannelKind;
  name: string;
  external_account_id: string;
  /** Vault secret name only; never the token. */
  secret_name: string;
  status: 'active' | 'paused' | 'error';
  last_event_at: string | null;
};

/** Queue row; also exported to Sales as `conversations_v1`. */
export type InboxConversationRow = {
  id: string;
  channel_id: string;
  channel_kind: InboxChannelKind;
  participant_id: string;
  participant_name: string;
  participant_handle: string | null;
  kind: 'dm' | 'comment_thread';
  status: 'open' | 'pending' | 'snoozed' | 'closed';
  assignee_name: string | null;
  priority: 'normal' | 'high';
  last_inbound_at: string | null;
  last_outbound_at: string | null;
  first_unanswered_at: string | null;
  sla_due_at: string | null;
  sla_state: 'ok' | 'warning' | 'breached';
  /** Meta 24h reply window. */
  reply_window_ends_at: string | null;
  sales_contact_id: string | null;
  sales_account_id: string | null;
  sales_opportunity_id: string | null;
  tags: string[];
  preview: string | null;
};

export type InboxMessageRow = {
  id: string;
  conversation_id: string;
  direction: 'inbound' | 'outbound' | 'note';
  body: string;
  sent_at: string;
  author_name: string | null;
  delivery_status: 'received' | 'draft' | 'queued' | 'sent' | 'failed';
  drafted_by_agent: boolean;
};

export type InboxSettingsRow = {
  first_response_sla_min: number;
  warning_at_pct: number;
  business_hours: string | null;
  notify_group: string | null;
  auto_assign: 'none' | 'round_robin';
};
