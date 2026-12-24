import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverApps,
  discoverBundles,
  manifestImports,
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
    expect(args).not.toContain('--unlisted');
    expect(args).not.toContain(token);
    expect(opts.env.FLUTICS_MARKETPLACE_TOKEN).toBe(token);
  });

  it('passes --unlisted for apps with imports', async () => {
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
      slugs: ['sales'],
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(0);
    const [, args] = execFn.mock.calls[0];
    expect(args).toContain('--unlisted');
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
    expect(logs[0]).not.toContain('(unlisted)');
  });

  it('dry-run shows unlisted apps and bundles when publishing all', async () => {
    const logs = [];
    const { failed } = await runPublishMarketplace({
      repoRoot,
      dryRun: true,
      log: (l) => logs.push(l),
    });
    expect(failed).toBe(0);
    expect(logs.some((l) => l.includes('sales@') && l.includes('(unlisted)'))).toBe(true);
    expect(logs.some((l) => /^would publish bundle business-suite@/.test(l))).toBe(true);
    const inv = logs.find((l) => l.startsWith('would publish inventory@'));
    expect(inv).toBeDefined();
    expect(inv).not.toContain('(unlisted)');
  });

  it('publishes bundles after apps with summary and description flags', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mp bundle '));
    await mkdir(path.join(dir, 'apps', 'solo'), { recursive: true });
    await writeFile(
      path.join(dir, 'apps', 'solo', 'flutics.yaml'),
      'slug: solo\nversion: 1.0.0\n',
    );
    await mkdir(path.join(dir, 'bundles', 'pack'), { recursive: true });
    await writeFile(
      path.join(dir, 'bundles', 'pack', 'flutics-bundle.yaml'),
      'slug: pack\nversion: 2.0.0\nsummary: One line\ndescription: Short text\n',
    );

    const logs = [];
    const execFn = vi.fn(async () => ({ code: 0, stdout: 'ok', stderr: '' }));
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      return { status: 404, ok: false };
    });

    const { failed } = await runPublishMarketplace({
      repoRoot: dir,
      token,
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(0);
    expect(execFn).toHaveBeenCalledTimes(2);
    const soloCall = execFn.mock.calls[0];
    const bundleCall = execFn.mock.calls[1];
    expect(soloCall[1]).not.toContain('--summary');
    expect(bundleCall[1]).toEqual(
      expect.arrayContaining(['--summary', 'One line', '--description', 'Short text']),
    );
    expect(bundleCall[1][bundleCall[1].length - 1]).toMatch(/flutics-bundle\.yaml$/);
    expect(logs[0]).toMatch(/^published solo@/);
    expect(logs[1]).toMatch(/^published bundle pack@/);
  });

  it('skips bundle when version is already listed', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mp skipbundle '));
    await mkdir(path.join(dir, 'apps', 'solo'), { recursive: true });
    await writeFile(path.join(dir, 'apps', 'solo', 'flutics.yaml'), 'slug: solo\nversion: 1.0.0\n');
    await mkdir(path.join(dir, 'bundles', 'pack'), { recursive: true });
    await writeFile(
      path.join(dir, 'bundles', 'pack', 'flutics-bundle.yaml'),
      'slug: pack\nversion: 2.0.0\nsummary: s\ndescription: d\n',
    );

    const logs = [];
    const execFn = vi.fn(async () => ({ code: 0, stdout: 'ok', stderr: '' }));
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/marketplace/v1/mine')) {
        return { ok: true, json: async () => ({ publisher: { slug: 'flutics' } }) };
      }
      if (url.includes('/listings/flutics/pack')) {
        return { ok: true, status: 200, json: async () => listingWithVersions(['2.0.0']) };
      }
      return { status: 404, ok: false };
    });

    const { failed } = await runPublishMarketplace({
      repoRoot: dir,
      token,
      fetchFn,
      execFn,
      log: (l) => logs.push(l),
    });

    expect(failed).toBe(0);
    expect(logs).toContain('skipped bundle pack@2.0.0 (already listed)');
    expect(execFn).toHaveBeenCalledOnce();
  });

  it('does not publish bundles when specific app slugs are given', async () => {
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

    expect(execFn).toHaveBeenCalledOnce();
    expect(logs.some((l) => l.includes('bundle'))).toBe(false);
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
    expect(apps[0].imports).toEqual([]);
  });

  it('parses imports on apps that depend on others', async () => {
    const apps = await discoverApps(path.join(repoRoot, 'apps'), ['sales']);
    expect(apps[0].imports.length).toBeGreaterThan(0);
    expect(apps[0].imports).toContain('inventory.items_v1');
  });
});

describe('manifestImports', () => {
  it('handles block list, inline, and empty', () => {
    expect(manifestImports('slug: x\n')).toEqual([]);
    expect(manifestImports('imports: []\n')).toEqual([]);
    expect(manifestImports('imports: [a.b, c.d]\n')).toEqual(['a.b', 'c.d']);
    expect(manifestImports('imports:\n  - foo.bar\n  - baz.qux\n')).toEqual(['foo.bar', 'baz.qux']);
    for (const yaml of [
      'imports:  # shared\n  - a.b\n',
      'imports:\n  # why\n\n  - a.b\nqueries:\n  q.x: {}\n',
      'imports:\n- a.b\n',
      'imports: [\n  a.b,\n]\n',
      'imports: [a.b] # why\r\n',
    ]) {
      expect(manifestImports(yaml)).toEqual(['a.b']);
    }
  });
});

describe('discoverBundles', () => {
  it('returns empty when bundles dir is missing', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mp nobundle '));
    expect(await discoverBundles(path.join(dir, 'bundles'))).toEqual([]);
  });

  it('fails on broken bundle manifest', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mp badbundle '));
    await mkdir(path.join(dir, 'b'), { recursive: true });
    await writeFile(path.join(dir, 'b', 'flutics-bundle.yaml'), 'slug: only\n');
    await expect(discoverBundles(dir)).rejects.toThrow(/missing slug or version/);
  });
});

describe('business-suite bundle manifest', () => {
  /** Frozen apps stay in the repo but are not part of the curated suite install. */
  const FROZEN_SUITE_APPS = new Set(['legal', 'marketing', 'people', 'roadmap']);

  it('lists each active suite app once with matching versions and import order', async () => {
    const bundlePath = path.join(repoRoot, 'bundles', 'business-suite', 'flutics-bundle.yaml');
    const yaml = await readFile(bundlePath, 'utf8');
    const appRefs = [...yaml.matchAll(/^\s+-\s+flutics\/([^@]+)@(.+)$/gm)].map((m) => ({
      slug: m[1],
      version: m[2].trim(),
    }));
    const discovered = await discoverApps(path.join(repoRoot, 'apps'));
    const suiteApps = discovered.filter((a) => !FROZEN_SUITE_APPS.has(a.slug));
    const bySlug = Object.fromEntries(discovered.map((a) => [a.slug, a]));

    expect(appRefs).toHaveLength(suiteApps.length);
    expect(new Set(appRefs.map((r) => r.slug)).size).toBe(suiteApps.length);
    for (const ref of appRefs) {
      expect(FROZEN_SUITE_APPS.has(ref.slug)).toBe(false);
      expect(bySlug[ref.slug]).toBeDefined();
      expect(ref.version).toBe(bySlug[ref.slug].version);
    }

    const index = Object.fromEntries(appRefs.map((r, i) => [r.slug, i]));
    for (const app of suiteApps) {
      const deps = new Set(app.imports.map((imp) => imp.split('.')[0]));
      for (const dep of deps) {
        expect(FROZEN_SUITE_APPS.has(dep), `${app.slug} imports frozen app ${dep}`).toBe(false);
        if (dep === app.slug) continue;
        expect(index[app.slug]).toBeGreaterThan(index[dep]);
      }
    }
  });
});