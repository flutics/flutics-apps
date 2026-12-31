import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DATA_KINDS = new Set(['insert_data', 'merge_data', 'update_data', 'delete_data']);
// Everyone outside the named group gets 403, ops-admin included. Name one only where the table's
// policies let a lower group write, or where that one group is meant.
const KEEP_REQUIRE = {
  'command-center:save_rule': 'ops-admin',
  'import:record_import_run': 'ops-admin',
  'people:decide_time_off': 'people-manager',
  'production:save_station': 'production-manager',
  'sales:save_fixed_cost': 'finance',
  'sales:save_payment_term': 'sales-manager',
  'sales:save_settings': 'ops-admin',
};

function dataActionsWithRequire(slug: string) {
  const yaml = readFileSync(new URL(`./${slug}/flutics.yaml`, import.meta.url), 'utf8');
  const actions = yaml.match(/^actions:\n([\s\S]*?)(?=^[a-z_]+:|$(?![\s\S]))/m)?.[1] ?? '';
  return actions.split(/^  - id: /m).slice(1).flatMap((body): [string, string][] => {
    const kind = body.match(/^    kind: (\S+)/m)?.[1] ?? '';
    const group = body.match(/^    require: (\S+)/m)?.[1];
    return group && DATA_KINDS.has(kind) ? [[`${slug}:${body.split('\n')[0].trim()}`, group]] : [];
  });
}

describe('require: on insert, merge, update and delete actions', () => {
  it('names a group only where the table policies are not enough', () => {
    const slugs = readdirSync(new URL('.', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(Object.fromEntries(slugs.flatMap(dataActionsWithRequire))).toEqual(KEEP_REQUIRE);
  });
});
