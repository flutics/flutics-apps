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

export type InboxParticipantRow = {
  id: string;
  channel_id: string;
  /** IGSID / PSID. */
  external_id: string;
  handle: string | null;
  display_name: string;
  avatar_url: string | null;
  sales_contact_id: string | null;
  sales_account_id: string | null;
};

/** Queue row; also exported to Sales as `conversations_v1`. */
export type InboxConversationRow = {
  id: string;
  channel_id: string;
  channel_kind: InboxChannelKind;
  participant_id: string;
  participant_name: string;
  participant_handle: string | null;
  /** Broker ids for sending a DM; only conversation_detail returns them. */
  channel_external_account_id?: string | null;
  participant_external_id?: string | null;
  kind: 'dm' | 'comment_thread';
  status: 'open' | 'pending' | 'snoozed' | 'closed';
  assignee?: string | null;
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
  /** Comment threads: the post the comments belong to. */
  post_ref: string | null;
  preview: string | null;
  /** Joined from Sales contacts_v1 / opportunities_v1 for display. */
  sales_contact_name: string | null;
  sales_account_name: string | null;
  sales_opportunity_title: string | null;
};

export type InboxMessageRow = {
  id: string;
  conversation_id: string;
  direction: 'inbound' | 'outbound' | 'note';
  /** Idempotency key (Meta message id for inbound). */
  source_key: string;
  body: string;
  attachments: { kind: string; url: string; name: string | null }[];
  sent_at: string;
  /** Flutics user id for outbound and notes; null for inbound. */
  author: string | null;
  /** Joined display: user name, or the participant for inbound. */
  author_name: string | null;
  delivery_status: 'received' | 'draft' | 'queued' | 'sent' | 'failed';
  /** Broker error when delivery_status is failed. */
  delivery_error?: string | null;
  /** Idempotency reference for a failed outbound retry. */
  client_ref?: string | null;
  drafted_by_agent: boolean;
  approved_by: string | null;
};

export type InboxSettingsRow = {
  first_response_sla_min: number;
  warning_at_pct: number;
  business_hours: string | null;
  notify_group: string | null;
  auto_assign: 'none' | 'round_robin';
};

export type InboxCannedReplyRow = {
  id: string;
  title: string;
  body: string;
  channel_kinds: InboxChannelKind[];
  active: boolean;
};
