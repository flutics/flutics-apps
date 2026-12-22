import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../', import.meta.url);

const read = (relative: string) => readFileSync(new URL(relative, ROOT), 'utf8');

/** Lines of a top-level manifest section (up to the next unindented key). */
function section(yaml: string, key: string): string[] {
  const lines = yaml.split('\n');
  const start = lines.indexOf(`${key}:`);
  if (start < 0) return [];
  const out: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line) && !line.startsWith('#')) break;
    out.push(line);
  }
  return out;
}

type Export = { visibility: string; shareWith: string[] };

function parseExports(yaml: string): Map<string, Export> {
  const result = new Map<string, Export>();
  let current: Export | undefined;
  for (const line of section(yaml, 'exports')) {
    const name = line.match(/^ {2}- name: (\S+)/);
    if (name) {
      current = { visibility: 'private', shareWith: [] };
      result.set(name[1], current);
      continue;
    }
    const visibility = line.match(/^ {4}visibility: (\S+)/);
    if (current && visibility) current.visibility = visibility[1];
    // Fail loudly on forms this line parser cannot read, rather than silently skipping grants.
    if (/^ {4}share_with:\s*(#.*)?$/.test(line)) throw new Error('share_with must be an inline [..] list');
    const share = line.match(/^ {4}share_with: \[(.*)\]/);
    if (current && share) current.shareWith = share[1].split(',').map((s) => s.trim()).filter(Boolean);
  }
  return result;
}

function parseImports(yaml: string): string[] {
  if (/^imports: *\[/m.test(yaml)) throw new Error('imports must be a block list');
  return section(yaml, 'imports')
    .map((line) => line.match(/^ {2}- ["']?([^\s"']+)/)?.[1])
    .filter((ref): ref is string => Boolean(ref));
}

const bundles = readdirSync(new URL('bundles/', ROOT)).filter((dir) =>
  existsSync(new URL(`bundles/${dir}/flutics-bundle.yaml`, ROOT)),
);

describe('inventory receipts exports', () => {
  const inventoryYaml = read('apps/inventory/flutics.yaml');

  function exportBlock(name: string): string {
    const start = inventoryYaml.indexOf(`\n  - name: ${name}\n`);
    const next = inventoryYaml.indexOf('\n  - name: ', start + 1);
    return next === -1 ? inventoryYaml.slice(start) : inventoryYaml.slice(start, next);
  }

  it('receipts_v1 keeps the published contract without purchase order columns', () => {
    const block = exportBlock('receipts_v1');
    const sql = block.split('    columns:')[0]!;
    expect(sql).not.toMatch(/\bpo_id\b/);
    expect(sql).not.toMatch(/\bpo_number\b/);
    expect(block).not.toMatch(/^\s+po_id: uuid$/m);
    expect(block).not.toMatch(/^\s+po_number: text$/m);
  });

  it('receipts_v2 exposes purchase order reference for Billing', () => {
    const block = exportBlock('receipts_v2');
    const sql = block.split('    columns:')[0]!;
    expect(sql).toMatch(/\bpo_id\b/);
    expect(sql).toMatch(/\bpo_number\b/);
    expect(block).toMatch(/^\s+po_id: uuid$/m);
    expect(block).toMatch(/^\s+po_number: text$/m);
  });
});

describe.each(bundles)('bundle %s cross-app exports', (bundle) => {
  const slugs = [...read(`bundles/${bundle}/flutics-bundle.yaml`).matchAll(/^ {2}- \S+\/(\S+)@/gm)].map((m) => m[1]);
  const manifests = new Map(slugs.map((slug) => [slug, read(`apps/${slug}/flutics.yaml`)]));
  const exportsBySlug = new Map([...manifests].map(([slug, yaml]) => [slug, parseExports(yaml)]));

  it('lists apps that exist', () => {
    expect(slugs.length).toBeGreaterThan(0);
  });

  it('grants every in-bundle import via public visibility or share_with', () => {
    const problems: string[] = [];
    for (const [importer, yaml] of manifests) {
      for (const ref of parseImports(yaml)) {
        const [exporter, name] = ref.split('.');
        const exports = exportsBySlug.get(exporter);
        if (!exports) {
          // An exporter outside the bundle is fine only if it is a real app, not a typo.
          if (!existsSync(new URL(`apps/${exporter}/flutics.yaml`, ROOT))) problems.push(`${importer} imports ${ref}: unknown app ${exporter}`);
          continue;
        }
        const exp = exports.get(name);
        if (!exp) problems.push(`${importer} imports ${ref}, but ${exporter} does not export it`);
        else if (exp.visibility !== 'public' && !exp.shareWith.includes(`app:${importer}`))
          problems.push(`${ref} is awaiting approval by ${exporter}: add app:${importer} to share_with`);
      }
    }
    expect(problems).toEqual([]);
  });
});
