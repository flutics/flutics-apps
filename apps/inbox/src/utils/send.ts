import { action, sendMetaMessage } from '@flutics/sdk';

export type Outbound = {
  conversationId: string;
  accountId: string;
  recipientId: string;
  body: string;
  clientRef: string;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 500);

type Delivery = Pick<Outbound, 'accountId' | 'recipientId' | 'body' | 'clientRef'>;

async function record(clientRef: string, status: 'sent' | 'failed', error?: string) {
  const args = error === undefined ? { client_ref: clientRef, status } : { client_ref: clientRef, status, error };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await action('mark_reply_status', args);
      return true;
    } catch {
      // The message is already queued; retry the local status write before giving up.
    }
  }
  return false;
}

// The message is queued first so a broker failure stays visible and can be retried.
async function deliver({ accountId, recipientId, body, clientRef }: Delivery) {
  try {
    await sendMetaMessage(accountId, recipientId, body);
  } catch (error) {
    await record(clientRef, 'failed', errorText(error));
    throw error;
  }
  // The broker already accepted it: do not report a failure and resend if only this write fails.
  await record(clientRef, 'sent');
}

export async function sendReply(reply: Outbound) {
  await action('send_reply', { conversation_id: reply.conversationId, body: reply.body, client_ref: reply.clientRef });
  return deliver(reply);
}

export async function sendDraft(draft: Omit<Outbound, 'conversationId'> & { messageId: string }) {
  await action('approve_draft', { message_id: draft.messageId, body: draft.body, client_ref: draft.clientRef });
  return deliver(draft);
}
