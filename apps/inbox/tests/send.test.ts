import { beforeEach, describe, expect, it, vi } from 'vitest';
import { action, sendMetaMessage } from '@flutics/sdk';
import { sendDraft, sendReply } from '../src/utils/send';

const stub = { conversationId: 'c1', accountId: '17841400000000001', recipientId: '17841455500000001', body: 'Oi', clientRef: '00000000-0000-4000-8000-000000000001' };
const calls: string[] = [];

beforeEach(() => {
  calls.length = 0;
  vi.mocked(action).mockReset().mockImplementation(async (id?: string) => {
    calls.push(id ?? '');
    return { columns: [], rows: [], row_count: 0, ms: 0 };
  });
  vi.mocked(sendMetaMessage).mockReset().mockImplementation(async () => {
    calls.push('meta');
    return { message_id: 'm1' };
  });
});

describe('outbound delivery', () => {
  it('queues, sends through the broker and records sent', async () => {
    await sendReply(stub);
    expect(calls).toEqual(['send_reply', 'meta', 'mark_reply_status']);
    expect(action).toHaveBeenLastCalledWith('mark_reply_status', { client_ref: stub.clientRef, status: 'sent' });
  });

  it('records the broker error and keeps the message for retry', async () => {
    vi.mocked(sendMetaMessage).mockRejectedValueOnce(new Error('the Meta account must be reconnected'));
    await expect(sendReply(stub)).rejects.toThrow('reconnect');
    expect(calls).toEqual(['send_reply', 'mark_reply_status']);
    expect(action).toHaveBeenLastCalledWith('mark_reply_status', {
      client_ref: stub.clientRef,
      status: 'failed',
      error: 'the Meta account must be reconnected',
    });
  });

  it('sends an approved draft the same way', async () => {
    await sendDraft({ ...stub, messageId: 'm9' });
    expect(calls).toEqual(['approve_draft', 'meta', 'mark_reply_status']);
    expect(action).toHaveBeenLastCalledWith('mark_reply_status', { client_ref: stub.clientRef, status: 'sent' });
  });

  it('does not fail a sent message when only the status write is lost', async () => {
    vi.mocked(action).mockImplementation(async (id?: string) => {
      calls.push(id ?? '');
      if (id === 'mark_reply_status') throw new Error('offline');
      return { columns: [], rows: [], row_count: 0, ms: 0 };
    });
    await expect(sendReply(stub)).resolves.toBeUndefined();
    expect(calls).toEqual(['send_reply', 'meta', 'mark_reply_status', 'mark_reply_status']);
  });
});
