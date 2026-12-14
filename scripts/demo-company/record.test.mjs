import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { uid, dayOffset } from './lib.mjs';
import { RecordingCli } from './lib.mjs';
import {
  PlanRecorder,
  substituteArgs,
  resolveArgs,
  validatePlan,
  auditRecordedPlan,
  indexResult,
  fmtTokenOf,
  resolveFmt,
} from './record.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const PLAN_PATH = join(__dir, 'sample-stack.plan.json');

describe('demo plan substitution', () => {
  it('round-trips args through substitute and resolve', () => {
    const today = '2026-06-15';
    const recordingStartedMs = Date.parse('2026-06-15T10:00:00.000Z');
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

    const ctx = { today, literalIds, uuidToRef, recordingStartedMs, results, steps: [] };
    const recorded = substituteArgs(original, ctx);
    assert.deepEqual(recorded.id, original.id);
    assert.deepEqual(recorded.on, { $date: 7 });
    assert.deepEqual(recorded.at, { $at: -3 });
    assert.deepEqual(recorded.to_location_id, { $ref: 's1.rows.0.id' });

    const roundTrip = resolveArgs(recorded, results, today, recordingStartedMs);
    assert.deepEqual(roundTrip, original);
  });

  it('round-trips $at with custom time (T15:00:00Z)', () => {
    const today = '2026-12-14';
    const recordingStartedMs = Date.now();
    const ctx = { today, literalIds: new Set(), uuidToRef: new Map(), recordingStartedMs, results: new Map(), steps: [] };
    const original = `${dayOffset(today, -2)}T15:00:00Z`;
    const tok = substituteArgs({ done_at: original }, ctx).done_at;
    assert.deepEqual(tok, { $at: -2, time: '15:00:00' });
    const back = resolveArgs({ done_at: tok }, new Map(), today, recordingStartedMs).done_at;
    assert.equal(back, original);
  });

  it('round-trips $iso millisecond timestamps', () => {
    const recordingStartedMs = Date.parse('2026-06-15T12:00:00.000Z');
    const replayNow = recordingStartedMs + 5_000;
    const original = new Date(replayNow).toISOString();
    const ctx = { today: '2026-06-15', literalIds: new Set(), uuidToRef: new Map(), recordingStartedMs, results: new Map(), steps: [] };
    const tok = substituteArgs({ snoozed_until: original }, ctx).snoozed_until;
    assert.deepEqual(tok, { $iso: 5000 });
    const back = resolveArgs({ snoozed_until: tok }, new Map(), '2026-06-15', recordingStartedMs).snoozed_until;
    assert.equal(back, original);
  });

  it('round-trips $ms epoch milliseconds', () => {
    const recordingStartedMs = 1_700_000_000_000;
    const original = recordingStartedMs + 42_000;
    const ctx = { today: '2026-06-15', literalIds: new Set(), uuidToRef: new Map(), recordingStartedMs, results: new Map(), steps: [] };
    const tok = substituteArgs({ timestamp: original }, ctx).timestamp;
    assert.deepEqual(tok, { $ms: 42_000 });
    const back = resolveArgs({ timestamp: tok }, new Map(), '2026-06-15', recordingStartedMs).timestamp;
    assert.equal(back, original);
  });

  it('round-trips $fmt PV-{yy} templates', () => {
    const recordingStartedMs = Date.parse('2026-12-14T00:00:00.000Z');
    const original = 'PV-26-0013';
    const tok = fmtTokenOf(original, recordingStartedMs);
    assert.deepEqual(tok, { $fmt: 'PV-{yy}-0013' });
    assert.equal(resolveFmt(tok.$fmt, recordingStartedMs), original);
    const title = 'PV-26-0013 · Estética Aurora';
    const tok2 = fmtTokenOf(title, recordingStartedMs);
    assert.deepEqual(tok2, { $fmt: 'PV-{yy}-0013 · Estética Aurora' });
    assert.equal(resolveFmt(tok2.$fmt, recordingStartedMs), title);
  });

  it('round-trips $find on inventory drafts_list rows', () => {
    const today = '2026-06-15';
    const recordingStartedMs = Date.now();
    const supplierId = 'bbbbbbbb-bbbb-4ccc-dddd-eeeeeeeeeeee';
    const draftId = 'cccccccc-bbbb-4ccc-dddd-eeeeeeeeeeee';
    const draftsStep = { kind: 'query', app: 'inventory', name: 'drafts_list', id: 's9' };
    const results = new Map([
      ['s9', { rows: [{ id: draftId, supplier_id: supplierId, supplier: 'Acme' }] }],
    ]);
    const uuidToRef = new Map([[draftId, 's9.rows.0.id']]);
    const ctx = {
      today,
      literalIds: new Set(),
      uuidToRef,
      recordingStartedMs,
      results,
      steps: [draftsStep],
    };
    const tok = substituteArgs({ draft_id: draftId }, ctx).draft_id;
    assert.deepEqual(tok, {
      $find: { from: 's9.rows', where: { supplier_id: supplierId }, get: 'id' },
    });
    const back = resolveArgs({ draft_id: tok }, results, today, recordingStartedMs).draft_id;
    assert.equal(back, draftId);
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

describe('RecordingCli', () => {
  it('sets inbox on inbox queries and propagates idem', async () => {
    const rec = new PlanRecorder({ today: '2026-01-01', literalIds: new Set() });
    const cli = new RecordingCli('demo-ws', rec);
    cli.run = async (args) => {
      assert.equal(args.includes('inbox'), args[1] === 'inbox');
      return { rows: [{ id: 'aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee' }] };
    };
    await cli.query('inbox', 'channels_list', {});
    await cli.action('sales', 'save_product', { code: 'x' }, { idem: true });
    await cli.action('inbox', 'send_reply', { body: 'hi' }, { idem: true });
    assert.equal(rec.steps.length, 3);
    assert.equal(rec.steps[0].inbox, true);
    assert.equal(rec.steps[0].app, 'inbox');
    assert.equal(rec.steps[1].idem, true);
    assert.equal(rec.steps[1].inbox, undefined);
    assert.equal(rec.steps[2].inbox, true);
    assert.equal(rec.steps[2].idem, true);
  });
});

describe('validatePlan rules', () => {
  it('rejects inbox/non-inbox $ref crossovers', () => {
    const plan = {
      version: 1,
      steps: [
        { id: 's1', kind: 'action', app: 'shipping', name: 'clear_sample_data', args: {} },
        { id: 's2', kind: 'action', app: 'production', name: 'clear_sample_data', args: {} },
        { id: 's3', kind: 'action', app: 'sales', name: 'clear_sample_data', args: {} },
        { id: 's4', kind: 'action', app: 'inventory', name: 'clear_sample_data', args: {} },
        { id: 's5', kind: 'action', app: 'billing', name: 'clear_sample', args: {} },
        { id: 's6', kind: 'action', app: 'marketing', name: 'clear_sample_data', args: {} },
        { id: 's7', kind: 'action', app: 'legal', name: 'clear_sample_data', args: {} },
        { id: 's8', kind: 'action', app: 'people', name: 'clear_sample_data', args: {} },
        { id: 's9', kind: 'action', app: 'inbox', name: 'clear_demo', args: {}, inbox: true },
        { id: 's10', kind: 'query', app: 'inbox', name: 'channels_list', args: {}, inbox: true },
        {
          id: 's11',
          kind: 'action',
          app: 'sales',
          name: 'save_product',
          args: { id: { $ref: 's10.rows.0.id' } },
        },
      ],
    };
    const errors = validatePlan(plan);
    assert.ok(errors.some((e) => /crosses inbox/.test(e)));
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
    const audit = auditRecordedPlan(plan);
    assert.equal(audit.length, 0, audit.join('\n'));
  });
});