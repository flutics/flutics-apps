import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FluticsError, action, connectMeta, disconnectMeta, listMetaConnections } from '@flutics/sdk';
import { disconnectAccount, loadConnections, startConnect } from '../src/utils/meta';

const empty = { columns: [], rows: [], row_count: 0, ms: 0 };

beforeEach(() => {
  vi.mocked(action).mockReset().mockResolvedValue(empty);
  vi.mocked(listMetaConnections).mockReset().mockResolvedValue({ connections: [] });
  vi.mocked(connectMeta).mockReset().mockResolvedValue({ url: 'https://broker.example/connect/abc' });
  vi.mocked(disconnectMeta).mockReset().mockResolvedValue({ ok: true });
});

describe('loading connections', () => {
  it('binds every connected account to a channel', async () => {
    vi.mocked(listMetaConnections).mockResolvedValue({ connections: [{ account_id: '17841400000000001', name: '@loja' }] });
    const r = await loadConnections();
    expect(r).toEqual({ admin: true, unsynced: 0, connections: [{ account_id: '17841400000000001', name: '@loja' }] });
    expect(action).toHaveBeenCalledWith('sync_meta_channel', { account_id: '17841400000000001', name: '@loja', connected: true });
  });

  it('shows an empty list without touching channels', async () => {
    expect(await loadConnections()).toEqual({ admin: true, connections: [], unsynced: 0 });
    expect(action).not.toHaveBeenCalled();
  });

  it('still lists accounts when the channel write is refused', async () => {
    vi.mocked(listMetaConnections).mockResolvedValue({ connections: [{ account_id: '1', name: 'a' }, { account_id: '2', name: 'b' }] });
    vi.mocked(action).mockRejectedValueOnce(new FluticsError('missing required group sales-manager', 403));
    const r = await loadConnections();
    expect(r.connections).toHaveLength(2);
    expect(r.unsynced).toBe(1);
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('reports a non-admin instead of failing', async () => {
    vi.mocked(listMetaConnections).mockRejectedValue(new FluticsError('only an organization administrator can manage Meta connections', 403));
    expect(await loadConnections()).toEqual({ admin: false, connections: [], unsynced: 0 });
    expect(action).not.toHaveBeenCalled();
  });

  it('does not hide other failures', async () => {
    vi.mocked(listMetaConnections).mockRejectedValue(new FluticsError('app does not declare the integrations:send permission', 403));
    await expect(loadConnections()).rejects.toThrow('integrations:send');
  });

  it('reports unavailable when the Meta integration is off', async () => {
    vi.mocked(listMetaConnections).mockRejectedValue(new FluticsError('the Meta integration is not available on this server', 404));
    expect(await loadConnections()).toEqual({ unavailable: true });
    vi.mocked(listMetaConnections).mockRejectedValue(new FluticsError('service unavailable', 503));
    expect(await loadConnections()).toEqual({ unavailable: true });
    expect(action).not.toHaveBeenCalled();
  });
});

describe('connect', () => {
  it('opens the broker link in a new tab', async () => {
    const tab = { opener: 'shell' as unknown };
    const open = vi.fn(() => tab);
    expect(await startConnect(open)).toEqual({ url: 'https://broker.example/connect/abc', opened: true });
    expect(open).toHaveBeenCalledWith('https://broker.example/connect/abc', '_blank');
    expect(tab.opener).toBeNull();
  });

  it('returns the link when the browser blocks the tab', async () => {
    expect(await startConnect(() => null)).toEqual({ url: 'https://broker.example/connect/abc', opened: false });
  });

  it('refuses a link that is not https', async () => {
    vi.mocked(connectMeta).mockResolvedValue({ url: 'javascript:alert(1)' });
    const open = vi.fn();
    await expect(startConnect(open)).rejects.toThrow('inválido');
    expect(open).not.toHaveBeenCalled();
  });
});

describe('disconnect', () => {
  it('disconnects at the broker, then pauses the channel', async () => {
    await disconnectAccount('17841400000000001');
    expect(disconnectMeta).toHaveBeenCalledWith('17841400000000001');
    expect(action).toHaveBeenCalledWith('sync_meta_channel', { account_id: '17841400000000001', name: '', connected: false });
  });

  it('keeps the channel active when the broker refuses', async () => {
    vi.mocked(disconnectMeta).mockRejectedValue(new FluticsError('not connected to this workspace', 404));
    await expect(disconnectAccount('17841400000000001')).rejects.toThrow('not connected');
    expect(action).not.toHaveBeenCalled();
  });
});
