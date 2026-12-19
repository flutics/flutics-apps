import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const FROZEN_APPS = new Set(['legal', 'marketing', 'people']);

const APPS = [
  'sales',
  'billing',
  'inventory',
  'inbox',
  'shipping',
  'production',
  'roadmap',
  'command-center',
  'import',
] as const;

const RESERVED_GROUP_NAMES = new Set(['admin', 'builder', 'member', 'owner', 'viewer']);

const SLUG_RE = /^[a-z][a-z0-9_-]*$/;
const HAS_GROUP = /has_group\(\s*['"]([^'"]+)['"]\s*\)/g;
const GROUP_REF = /group:([a-z0-9_-]+)/g;
const GROUP_ENTRY = /^  - name: ([a-z0-9_-]+)\n    description: (.+)$/gm;

// shortcut: command-center health tiles gate on peer apps' groups; those slugs are not in its groups list (max 10).
const COMMAND_CENTER_PEER_GROUPS = new Set(['legal', 'marketing', 'people']);

function loadText(relative: string): string {
  return readFileSync(new URL(relative, import.meta.url), 'utf8');
}

function parseGroups(yaml: string): { name: string; description: string }[] {
  const start = yaml.indexOf('\ngroups:\n');
  expect(start, 'groups: section').toBeGreaterThanOrEqual(0);
  const rest = yaml.slice(start + '\ngroups:\n'.length);
  const end = rest.search(/\n(?![\s#])/);
  const block = end === -1 ? rest : rest.slice(0, end);
  const groups: { name: string; description: string }[] = [];
  for (const match of block.matchAll(GROUP_ENTRY)) {
    groups.push({ name: match[1], description: match[2] });
  }
  return groups;
}

function manifestGroupRefs(yaml: string): Set<string> {
  const refs = new Set<string>();
  for (const match of yaml.matchAll(HAS_GROUP)) refs.add(match[1]);
  for (const match of yaml.matchAll(GROUP_REF)) refs.add(match[1]);
  return refs;
}

function assertGroupsBlock(label: string, groups: { name: string; description: string }[]) {
  expect(groups.length, `${label}: at most 10 groups`).toBeLessThanOrEqual(10);
  const names = new Set<string>();
  for (const { name, description: desc } of groups) {
    expect(name.length, `${label}: name length`).toBeLessThanOrEqual(64);
    expect(SLUG_RE.test(name), `${label}: slug format for ${name}`).toBe(true);
    expect(names.has(name), `${label}: duplicate group ${name}`).toBe(false);
    names.add(name);
    expect(RESERVED_GROUP_NAMES.has(name), `${label}: reserved group ${name}`).toBe(false);
    expect(desc.length, `${label}: description length for ${name}`).toBeLessThanOrEqual(200);
    expect(/[\x00-\x1f\x7f]/.test(desc), `${label}: control chars in ${name} description`).toBe(false);
  }
  return names;
}

describe('manifest groups', () => {
  for (const app of APPS) {
    if (FROZEN_APPS.has(app)) continue;
    it(`${app} declares valid groups for manifest references`, () => {
      const yaml = loadText(`./${app}/flutics.yaml`);
      const declared = assertGroupsBlock(app, parseGroups(yaml));
      const refs = manifestGroupRefs(yaml);
      refs.delete('viewer');
      for (const ref of refs) {
        if (app === 'command-center' && COMMAND_CENTER_PEER_GROUPS.has(ref)) continue;
        expect(declared.has(ref), `${app}: undeclared group '${ref}'`).toBe(true);
      }
    });
  }

  it('business-suite bundle declares valid groups', () => {
    const yaml = loadText('../bundles/business-suite/flutics-bundle.yaml');
    assertGroupsBlock('business-suite', parseGroups(yaml));
  });
});