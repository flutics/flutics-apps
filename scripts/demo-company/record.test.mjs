import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { uid, dayOffset } from './lib.mjs';
import {
  PlanRecorder,
  substituteArgs,
  resolveArgs,
  validatePlan,
  indexResult,
} from './record.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const PLAN_PATH = join(__dir, 'sample-stack.plan.json');

describe('demo plan substitution', () => {
  it('round-trips args through substitute and resolve', () => {
    const today = '2026-06-15';
    const literalIds = new Set([uid('helioforma:product:SKU1')]);
    const uuidToRef = new Map();
    const results = new Map();

    const s1 = { rows: [{ id: 'aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee', code: 'WH1' }] };
    indexResult(s1, 's1', uuidToRef);
    results.set('s1', s1);

    const original = {
      to_location_id: 'aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee',
      id: uid('helioforma:product:SKU1'),
      on: dayOffset(today, 7),
      at: `${dayOffset(today, -3)}T12:00:00Z`,
      nested: { ref: 'aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee' },
    };

    const recorded = substituteArgs(original, { today, literalIds, uuidToRef });
    assert.deepEqual(recorded.id, original.id);
    assert.deepEqual(recorded.on, { $date: 7 });
    assert.deepEqual(recorded.at, { $at: -3 });
    assert.deepEqual(recorded.to_location_id, { $ref: 's1.rows.0.id' });

    const roundTrip = resolveArgs(recorded, results, today);
    assert.deepEqual(roundTrip, original);
  });

  it('PlanRecorder assigns sequential step ids', () => {
    const today = '2026-01-01';
    const rec = new PlanRecorder({ today, literalIds: new Set() });
    rec.recordStep({ kind: 'query', app: 'sales', name: 'products_list', args: { limit: 1 } }, { rows: [] });
    rec.recordStep({ kind: 'action', app: 'sales', name: 'save_product', args: { code: 'x' }, idem: true, inbox: false }, { rows: [{ id: '11111111-2222-4333-8444-555555555555' }] });
    const plan = rec.toPlan();
    assert.equal(plan.version, 1);
    assert.equal(plan.steps.length, 2);
    assert.equal(plan.steps[0].id, 's1');
    assert.equal(plan.steps[1].id, 's2');
    assert.equal(plan.steps[1].idem, true);
    assert.equal(plan.steps[0].kind, 'query');
  });
});

describe('sample-stack.plan.json', () => {
  it('validates when the recorded plan is present', () => {
    if (!existsSync(PLAN_PATH)) {
      return;
    }
    const plan = JSON.parse(readFileSync(PLAN_PATH, 'utf8'));
    const errors = validatePlan(plan);
    assert.equal(errors.length, 0, errors.join('\n'));
  });
});