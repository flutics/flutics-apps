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

/** @param {string} yaml */
export function manifestImports(yaml) {
  const imports = new Set();
  const inline = yaml.match(/^imports:\s*\[([^\]]*)\]\s*$/m);
  if (inline) {
    const inner = inline[1].trim();
    if (inner) {
      for (const part of inner.split(',')) {
        const s = part.trim().replace(/^['"]|['"]$/g, '');
        if (s) imports.add(s);
      }
    }
    return [...imports];
  }
  const blockRe = /^imports:\s*\n((?:[ \t]+-\s+.+\n?)+)/gm;
  let m;
  while ((m = blockRe.exec(yaml)) !== null) {
    for (const line of m[1].split('\n')) {
      const item = line.match(/^[ \t]+-\s+(.+)$/);
      if (item) imports.add(item[1].trim());
    }
  }
  return [...imports];
}

/** @param {string} fluticsYamlPath */
export async function readAppManifest(fluticsYamlPath) {
  const yaml = await readFile(fluticsYamlPath, 'utf8');
  const slug = manifestField(yaml, 'slug');
  const version = manifestField(yaml, 'version');
  if (!slug || !version) {
    throw new Error(`missing slug or version in ${fluticsYamlPath}`);
  }
  const imports = manifestImports(yaml);
  return { slug, version, imports };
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
      const { slug, version, imports } = await readAppManifest(manifestPath);
      if (filter && !filter.has(slug)) continue;
      apps.push({ dir, slug, version, imports });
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

/** @param {string} bundleYamlPath */
export async function readBundleManifest(bundleYamlPath) {
  const yaml = await readFile(bundleYamlPath, 'utf8');
  const slug = manifestField(yaml, 'slug');
  const version = manifestField(yaml, 'version');
  const summary = manifestField(yaml, 'summary');
  const description = manifestField(yaml, 'description');
  if (!slug || !version) {
    throw new Error(`missing slug or version in ${bundleYamlPath}`);
  }
  return { slug, version, summary, description, manifestPath: bundleYamlPath };
}

/**
 * @param {string} bundlesDir
 */
export async function discoverBundles(bundlesDir) {
  let names;
  try {
    names = await readdir(bundlesDir, { withFileTypes: true });
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') return [];
    throw err;
  }
  const bundles = [];
  for (const ent of names) {
    if (!ent.isDirectory()) continue;
    const manifestPath = path.join(bundlesDir, ent.name, 'flutics-bundle.yaml');
    try {
      bundles.push(await readBundleManifest(manifestPath));
    } catch (err) {
      if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') continue;
      throw err;
    }
  }
  bundles.sort((a, b) => a.slug.localeCompare(b.slug));
  return bundles;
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
/**
 * @param {{
 *   unlisted?: boolean;
 *   summary?: string;
 *   description?: string;
 * }} publishOpts
 */
export async function runFluticsMarketplacePublish(
  execFn,
  fluticsBin,
  marketplaceUrl,
  targetPath,
  token,
  env = process.env,
  publishOpts = {},
) {
  const args = ['publish', '--marketplace', '--marketplace-url', marketplaceUrl];
  if (publishOpts.unlisted) args.push('--unlisted');
  if (publishOpts.summary) args.push('--summary', publishOpts.summary);
  if (publishOpts.description) args.push('--description', publishOpts.description);
  args.push(targetPath);
  return execFn(fluticsBin, args, {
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

  const appsDir = path.join(repoRoot, 'apps');
  const bundlesDir = path.join(repoRoot, 'bundles');
  const apps = await discoverApps(appsDir, opts.slugs);
  const publishBundles = !opts.slugs?.length;
  const bundles = publishBundles ? await discoverBundles(bundlesDir) : [];
  let failed = 0;

  if (dryRun) {
    for (const app of apps) {
      const unlisted = app.imports.length > 0 ? ' (unlisted)' : '';
      log(`would publish ${app.slug}@${app.version}${unlisted}`);
    }
    for (const bundle of bundles) {
      log(`would publish bundle ${bundle.slug}@${bundle.version}`);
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
      const unlisted = app.imports.length > 0;
      const { code, stdout, stderr } = await runFluticsMarketplacePublish(
        opts.execFn,
        fluticsBin,
        marketplaceUrl,
        app.dir,
        token,
        env,
        { unlisted },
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

  for (const bundle of bundles) {
    try {
      const listing = await fetchPublicListing(fetchFn, marketplaceUrl, publisher, bundle.slug);
      if (versionAlreadyListed(listing, bundle.version)) {
        log(`skipped bundle ${bundle.slug}@${bundle.version} (already listed)`);
        continue;
      }
      if (!opts.execFn) {
        throw new Error('execFn required for publish');
      }
      const publishOpts = {};
      if (bundle.summary) publishOpts.summary = bundle.summary;
      if (bundle.description) publishOpts.description = bundle.description;
      const { code, stdout, stderr } = await runFluticsMarketplacePublish(
        opts.execFn,
        fluticsBin,
        marketplaceUrl,
        bundle.manifestPath,
        token,
        env,
        publishOpts,
      );
      const combined = `${stdout}\n${stderr}`;
      if (code === 0) {
        log(`published bundle ${bundle.slug}@${bundle.version}`);
        continue;
      }
      if (isPublishSkipError(combined)) {
        log(`skipped bundle ${bundle.slug}@${bundle.version} (already submitted)`);
        continue;
      }
      log(`failed bundle ${bundle.slug}@${bundle.version}`);
      failed += 1;
    } catch (err) {
      log(`failed bundle ${bundle.slug}@${bundle.version}`);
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