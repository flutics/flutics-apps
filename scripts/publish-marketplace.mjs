/**
 * Publish every app under apps/ to the Flutics marketplace via the core CLI:
 *   flutics publish --marketplace [DIR] --marketplace-url URL
 *
 * The CLI reads the publisher token from FLUTICS_MARKETPLACE_TOKEN (not argv).
 * This script expects FLUTICS_PUBLISHER_TOKEN and copies it into that env var for the child.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_MARKETPLACE_URL = 'https://login.flutics.com';

/** @param {string} yaml @param {string} key */
export function manifestField(yaml, key) {
  const re = new RegExp(`^${key}:\\s*(.+)$`, 'm');
  const m = yaml.match(re);
  if (!m) return '';
  return m[1].trim().replace(/^['"]|['"]$/g, '');
}

/** @param {string} fluticsYamlPath */
export async function readAppManifest(fluticsYamlPath) {
  const yaml = await readFile(fluticsYamlPath, 'utf8');
  const slug = manifestField(yaml, 'slug');
  const version = manifestField(yaml, 'version');
  if (!slug || !version) {
    throw new Error(`missing slug or version in ${fluticsYamlPath}`);
  }
  return { slug, version };
}

/**
 * @param {string} appsDir
 * @param {string[] | undefined} onlySlugs
 */
export async function discoverApps(appsDir, onlySlugs) {
  const filter = onlySlugs?.length ? new Set(onlySlugs) : null;
  const names = await readdir(appsDir, { withFileTypes: true });
  const apps = [];
  for (const ent of names) {
    if (!ent.isDirectory()) continue;
    const dir = path.join(appsDir, ent.name);
    const manifestPath = path.join(dir, 'flutics.yaml');
    try {
      const { slug, version } = await readAppManifest(manifestPath);
      if (filter && !filter.has(slug)) continue;
      apps.push({ dir, slug, version });
    } catch (err) {
      // Only a directory without flutics.yaml is "not an app"; a broken manifest must fail loudly.
      if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') continue;
      throw err;
    }
  }
  apps.sort((a, b) => a.slug.localeCompare(b.slug));
  if (filter) {
    for (const s of filter) {
      if (!apps.some((a) => a.slug === s)) {
        throw new Error(`unknown app slug: ${s}`);
      }
    }
  }
  return apps;
}

/**
 * Public catalog listing JSON (approved versions only) or null when not found.
 * @param {unknown} listing
 * @param {string} version
 */
export function versionAlreadyListed(listing, version) {
  if (!listing || typeof listing !== 'object') return false;
  const versions = /** @type {{ version?: string }[]} */ (/** @type {{ versions?: unknown }} */ (listing).versions);
  if (!Array.isArray(versions)) return false;
  return versions.some((v) => v && v.version === version);
}

/** @param {string} output */
export function isPublishSkipError(output) {
  const s = output.toLowerCase();
  return (
    s.includes('duplicate_version') ||
    s.includes('version already exists') ||
    s.includes('already exists') ||
    s.includes('pending review')
  );
}

/**
 * @param {typeof fetch} fetchFn
 * @param {string} baseUrl
 * @param {string} publisher
 * @param {string} slug
 */
export async function fetchPublicListing(fetchFn, baseUrl, publisher, slug) {
  const url = `${baseUrl.replace(/\/$/, '')}/marketplace/v1/listings/${encodeURIComponent(publisher)}/${encodeURIComponent(slug)}`;
  const res = await fetchFn(url);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`catalog ${slug}: HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * @param {typeof fetch} fetchFn
 * @param {string} baseUrl
 * @param {string} token
 */
export async function fetchPublisherSlug(fetchFn, baseUrl, token) {
  const url = `${baseUrl.replace(/\/$/, '')}/marketplace/v1/mine`;
  const res = await fetchFn(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`publisher profile: HTTP ${res.status}`);
  }
  const body = await res.json();
  const slug = body?.publisher?.slug;
  if (typeof slug !== 'string' || !slug) {
    throw new Error('publisher profile missing publisher.slug');
  }
  return slug;
}

/**
 * @param {(
 *   cmd: string,
 *   args: string[],
 *   opts: { env?: Record<string, string>; cwd?: string }
 * ) => Promise<{ code: number; stdout: string; stderr: string }>} execFn
 */
export async function runFluticsMarketplacePublish(execFn, fluticsBin, marketplaceUrl, appDir, token, env = process.env) {
  return execFn(fluticsBin, ['publish', '--marketplace', '--marketplace-url', marketplaceUrl, appDir], {
    env: { ...env, FLUTICS_MARKETPLACE_TOKEN: token },
  });
}

export function requirePublisherToken(env = process.env) {
  const token = env.FLUTICS_PUBLISHER_TOKEN;
  if (!token) {
    throw new Error('set FLUTICS_PUBLISHER_TOKEN to a marketplace publisher token (flmp_…)');
  }
  if (!token.startsWith('flmp_')) {
    throw new Error('FLUTICS_PUBLISHER_TOKEN must be a publisher token (flmp_…)');
  }
  return token;
}

/**
 * @param {{
 *   repoRoot?: string;
 *   dryRun?: boolean;
 *   slugs?: string[];
 *   token?: string;
 *   marketplaceUrl?: string;
 *   fluticsBin?: string;
 *   fetchFn?: typeof fetch;
 *   execFn?: PublishExecFn;
 *   log?: (line: string) => void;
 *   env?: Record<string, string | undefined>;
 * }} opts
 */
export async function runPublishMarketplace(opts = {}) {
  const env = opts.env ?? process.env;
  const repoRoot = opts.repoRoot ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dryRun = Boolean(opts.dryRun);
  const marketplaceUrl = opts.marketplaceUrl ?? env.FLUTICS_MARKETPLACE_URL ?? DEFAULT_MARKETPLACE_URL;
  const fluticsBin = opts.fluticsBin ?? env.FLUTICS_BIN ?? 'flutics';
  const fetchFn = opts.fetchFn ?? fetch;
  const log = opts.log ?? ((line) => console.log(line));

  const apps = await discoverApps(path.join(repoRoot, 'apps'), opts.slugs);
  let failed = 0;

  if (dryRun) {
    for (const app of apps) {
      log(`would publish ${app.slug}@${app.version}`);
    }
    return { failed: 0 };
  }

  const token = opts.token ?? requirePublisherToken(env);
  const publisher = await fetchPublisherSlug(fetchFn, marketplaceUrl, token);

  for (const app of apps) {
    try {
      const listing = await fetchPublicListing(fetchFn, marketplaceUrl, publisher, app.slug);
      if (versionAlreadyListed(listing, app.version)) {
        log(`skipped ${app.slug}@${app.version} (already listed)`);
        continue;
      }
      if (!opts.execFn) {
        throw new Error('execFn required for publish');
      }
      const { code, stdout, stderr } = await runFluticsMarketplacePublish(
        opts.execFn,
        fluticsBin,
        marketplaceUrl,
        app.dir,
        token,
        env,
      );
      const combined = `${stdout}\n${stderr}`;
      if (code === 0) {
        log(`published ${app.slug}@${app.version}`);
        continue;
      }
      if (isPublishSkipError(combined)) {
        log(`skipped ${app.slug}@${app.version} (already submitted)`);
        continue;
      }
      log(`failed ${app.slug}@${app.version}`);
      failed += 1;
    } catch (err) {
      log(`failed ${app.slug}@${app.version}`);
      failed += 1;
    }
  }

  return { failed };
}

/** @typedef {(
 *   cmd: string,
 *   args: string[],
 *   opts: { env?: Record<string, string>; cwd?: string }
 * ) => Promise<{ code: number; stdout: string; stderr: string }>} PublishExecFn */

export function defaultExecFn(cmd, args, { env, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      stdout += d;
    });
    child.stderr.on('data', (d) => {
      stderr += d;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const dryRun = argv.includes('--dry-run');
  const slugs = argv.filter((a) => a !== '--dry-run');
  const { failed } = await runPublishMarketplace({
    dryRun,
    slugs: slugs.length ? slugs : undefined,
    execFn: defaultExecFn,
  });
  process.exit(failed > 0 ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}