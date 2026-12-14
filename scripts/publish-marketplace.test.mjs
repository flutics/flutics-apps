import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverApps,
  isPublishSkipError,
  requirePublisherToken,
  runPublishMarketplace,
  versionAlreadyListed,
} from './publish-marketplace.mjs';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const token = 'flmp_test_secret_value';

function listingWithVersions(versions) {
  return { versions: versions.map((version) => ({ version })) };
}

describe('versionAlreadyListed', () => {
  it('matches an approved catalog version', () => {
    expect(versionAlreadyListed(listingWithVersions(['1.0.0', '1.0.1']), '1.0.1')).toBe(true);
    expect(versionAlreadyListed(listingWithVersions(['1.0.0']), '2.0.0')).toBe(false);
  });
});

describe('isPublishSkipError', () => {
  it('treats duplicate and pending messages as skip', () => {
    expect(isPublishSkipError('{"error":"duplicate_version"}')).toBe(true);
    expect(isPublishSkipError('version already exists')).toBe(true);
    expect(isPublishSkipError('pending review')).toBe(true);
    expect(isPublishSkipError('validation failed')).toBe(false);
  });
});

describe('requirePublisherToken', () => {
  it('errors when missing or invalid', () => {
    expect(() => requirePublisherToken({})).toThrow(/FLUTICS_PUBLISHER_TOKEN/);
    expect(() => requirePublisherToken({ FLUTICS_PUBLISHER_TOKEN: 'nope' })).toThrow(/flmp_/);
    expect(requirePublisherToken({ FLUTICS_PUBLISHER_TOKEN: token })).toBe(token);
  });
});

describe('runPublishMarketplace', () => {
  let inventoryVersion = '0.0.0';
  beforeAll(async () => {
    const apps = await discoverApps(path.join(repoRoot, 'apps'), ['inventory']);
    inventoryVersion = apps[0].version;
  });

  it('skips when the version is already in the public catalog', async () => {
    const logs = [];
    const execFn = vi.fn();
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      if (url.includes('/listings/flutics/inventory')) {
        return { ok: true, status: 200, json: async () => listingWithVersions([inventoryVersion]) };
      }
      throw new Error(`unexpected ${url}`);
    });

    const { failed } = await runPublishMarketplace({
      repoRoot,
      token,
      slugs: ['inventory'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(0);
    expect(logs).toEqual([`skipped inventory@${inventoryVersion} (already listed)`]);
    expect(execFn).not.toHaveBeenCalled();
  });

  it('publishes when the version is not listed', async () => {
    const logs = [];
    const execFn = vi.fn(async () => ({ code: 0, stdout: 'ok', stderr: '' }));
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      return { status: 404, ok: false };
    });

    const { failed } = await runPublishMarketplace({
      repoRoot,
      token,
      slugs: ['inventory'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(0);
    expect(logs).toEqual([`published inventory@${inventoryVersion}`]);
    expect(execFn).toHaveBeenCalledOnce();
    const [, args, opts] = execFn.mock.calls[0];
    expect(args).toContain('--marketplace');
    expect(args).not.toContain(token);
    expect(opts.env.FLUTICS_MARKETPLACE_TOKEN).toBe(token);
  });

  it('skips duplicate_version from the CLI', async () => {
    const logs = [];
    const execFn = vi.fn(async () => ({
      code: 1,
      stdout: '',
      stderr: '{"error":"duplicate_version"}',
    }));
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      return { status: 404, ok: false };
    });

    const { failed } = await runPublishMarketplace({
      repoRoot,
      token,
      slugs: ['inventory'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(0);
    expect(logs[0]).toMatch(/^skipped inventory@/);
  });

  it('counts failures and continues', async () => {
    const logs = [];
    const execFn = vi.fn(async () => ({ code: 1, stdout: '', stderr: 'boom' }));
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      return { status: 404, ok: false };
    });

    const { failed } = await runPublishMarketplace({
      repoRoot,
      token,
      slugs: ['inventory', 'sales'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(2);
    expect(logs.filter((l) => l.startsWith('failed '))).toHaveLength(2);
    expect(execFn).toHaveBeenCalledTimes(2);
  });

  it('dry-run never calls fetch or publish', async () => {
    const logs = [];
    const fetchFn = vi.fn();
    const execFn = vi.fn();
    const { failed } = await runPublishMarketplace({
      repoRoot,
      token,
      dryRun: true,
      slugs: ['inventory'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });
    expect(failed).toBe(0);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(execFn).not.toHaveBeenCalled();
    expect(logs[0]).toMatch(/^would publish inventory@/);
  });

  it('dry-run needs no token', async () => {
    const { failed } = await runPublishMarketplace({
      repoRoot, dryRun: true, slugs: ['inventory'], env: {}, log: () => {},
    });
    expect(failed).toBe(0);
  });

  it('a broken manifest fails discovery, a dir without flutics.yaml is ignored', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mp apps '));
    await mkdir(path.join(dir, 'notapp'));
    await mkdir(path.join(dir, 'bad'));
    await writeFile(path.join(dir, 'bad', 'flutics.yaml'), 'slug: bad\n');
    await expect(discoverApps(dir)).rejects.toThrow(/missing slug or version/);
    await writeFile(path.join(dir, 'bad', 'flutics.yaml'), 'slug: ok\nversion: 1.0.0\n');
    expect((await discoverApps(dir)).map((a) => a.slug)).toEqual(['ok']);
  });

  it('never prints the token', async () => {
    const logs = [];
    const execFn = vi.fn(async () => ({ code: 0, stdout: 'ok', stderr: '' }));
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      return { status: 404, ok: false };
    });
    await runPublishMarketplace({
      repoRoot,
      token,
      slugs: ['inventory'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });
    const out = logs.join('\n');
    expect(out).not.toContain(token);
    expect(out).not.toContain('flmp_');
  });
});

describe('discoverApps', () => {
  it('resolves inventory from the repo', async () => {
    const apps = await discoverApps(path.join(repoRoot, 'apps'), ['inventory']);
    expect(apps).toHaveLength(1);
    expect(apps[0].slug).toBe('inventory');
    expect(apps[0].version).toMatch(/^\d+\.\d+\.\d+/);
  });
});