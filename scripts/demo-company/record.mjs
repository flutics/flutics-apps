// Plan substitution for demo record mode: refs to prior step results, relative dates, and replay resolve.
import { writeFileSync } from 'node:fs';
import { dayOffset } from './lib.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AT_TS_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
const ISO_MS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MS_WINDOW = 900 * 86400000;

const CLEAR_HEAD = [
  ['shipping', 'clear_sample_data'],
  ['production', 'clear_sample_data'],
  ['sales', 'clear_sample_data'],
  ['inventory', 'clear_sample_data'],
  ['billing', 'clear_sample'],
  ['marketing', 'clear_sample_data'],
  ['legal', 'clear_sample_data'],
  ['people', 'clear_sample_data'],
  ['inbox', 'clear_demo'],
];

export function isUuid(s) {
  return typeof s === 'string' && UUID_RE.test(s);
}

/** Walk JSON; paths use dotted keys and numeric array indexes (no `rows` prefix added here). */
export function walkJson(value, visit, path = '') {
  visit(value, path);
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((v, i) => walkJson(v, visit, path ? `${path}.${i}` : String(i)));
    return;
  }
  for (const [k, v] of Object.entries(value)) {
    walkJson(v, visit, path ? `${path}.${k}` : k);
  }
}

export function dateOffsetOf(value, today) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const n = Math.round((Date.parse(`${value}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  if (n < -900 || n > 900) return null;
  return n;
}

/** Day offset and optional wall time for Zulu timestamps without fractional seconds. */
export function atOffsetOf(value, today) {
  const m = typeof value === 'string' && value.match(AT_TS_RE);
  if (!m) return null;
  const n = dateOffsetOf(m[1], today);
  if (n == null) return null;
  const time = `${m[2]}:${m[3]}:${m[4]}`;
  return { n, time };
}

export function isoMsOffsetOf(value, recordingStartedMs) {
  if (typeof value !== 'string' || !ISO_MS_RE.test(value)) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  const delta = t - recordingStartedMs;
  if (Math.abs(delta) > MS_WINDOW) return null;
  return delta;
}

export function msOffsetOf(value, recordingStartedMs) {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  if (value < 1_000_000_000_000 || value >= 10_000_000_000_000) return null;
  const delta = value - recordingStartedMs;
  if (Math.abs(delta) > MS_WINDOW) return null;
  return delta;
}

export function recordingYearYY(recordingStartedMs) {
  return String(new Date(recordingStartedMs).getUTCFullYear() % 100).padStart(2, '0');
}

export function fmtTokenOf(value, recordingStartedMs) {
  if (typeof value !== 'string') return null;
  const yy = recordingYearYY(recordingStartedMs);
  if (!value.includes(`PV-${yy}-`)) return null;
  return { $fmt: value.replaceAll(`PV-${yy}-`, 'PV-{yy}-') };
}

export function resolveFmt(template, replayNowMs = Date.now()) {
  const yy = String(new Date(replayNowMs).getUTCFullYear() % 100).padStart(2, '0');
  return template.replaceAll('{yy}', yy);
}

export function indexResult(result, stepId, uuidToRef) {
  walkJson(result, (v, path) => {
    if (!isUuid(v) || !path) return;
    if (!uuidToRef.has(v)) uuidToRef.set(v, `${stepId}.${path}`);
  });
}

function draftFindToken(ref, ctx) {
  const m = /^([^.]+)\.rows\.(\d+)\.(\w+)$/.exec(ref);
  if (!m) return null;
  const [, stepId, idx, getField] = m;
  const step = ctx.steps?.find((s) => s.id === stepId);
  if (!step || step.app !== 'inventory' || step.name !== 'drafts_list' || getField !== 'id') return null;
  const row = ctx.results?.get(stepId)?.rows?.[Number(idx)];
  if (!row || row.supplier_id == null) return null;
  return {
    $find: {
      from: `${stepId}.rows`,
      where: { supplier_id: substituteValue(row.supplier_id, ctx) },
      get: getField,
    },
  };
}

function uuidRefToken(ref, ctx) {
  const find = draftFindToken(ref, ctx);
  if (find) return find;
  return { $ref: ref };
}

export function substituteValue(value, ctx) {
  if (typeof value === 'number') {
    const d = msOffsetOf(value, ctx.recordingStartedMs);
    if (d != null) return { $ms: d };
    return value;
  }
  if (Array.isArray(value)) return value.map((v) => substituteValue(v, ctx));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = substituteValue(v, ctx);
    return out;
  }
  if (typeof value !== 'string') return value;
  if (ctx.literalIds.has(value)) return value;
  const ref = ctx.uuidToRef.get(value);
  if (ref) return uuidRefToken(ref, ctx);
  const at = atOffsetOf(value, ctx.today);
  if (at != null) {
    const tok = { $at: at.n };
    if (at.time !== '12:00:00') tok.time = at.time;
    return tok;
  }
  const dateN = dateOffsetOf(value, ctx.today);
  if (dateN != null) return { $date: dateN };
  const isoD = isoMsOffsetOf(value, ctx.recordingStartedMs);
  if (isoD != null) return { $iso: isoD };
  const fmt = fmtTokenOf(value, ctx.recordingStartedMs);
  if (fmt) return fmt;
  return value;
}

export function substituteArgs(args, ctx) {
  return substituteValue(args, ctx);
}

function pathGet(root, parts) {
  let cur = root;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[/^\d+$/.test(p) ? Number(p) : p];
  }
  return cur;
}

function getFromCollection(from, results) {
  const dot = from.indexOf('.');
  const stepId = dot < 0 ? from : from.slice(0, dot);
  const path = dot < 0 ? [] : from.slice(dot + 1).split('.');
  return pathGet(results.get(stepId), path);
}

function rowMatches(row, where, results, today, replayNowMs) {
  for (const [k, expected] of Object.entries(where)) {
    const exp = resolveValue(expected, results, today, replayNowMs);
    if (row[k] !== exp) return false;
  }
  return true;
}

export function resolveValue(value, results, today, replayNowMs = Date.now()) {
  if (Array.isArray(value)) return value.map((v) => resolveValue(v, results, today, replayNowMs));
  if (value && typeof value === 'object') {
    if (Object.prototype.hasOwnProperty.call(value, '$ref') && typeof value.$ref === 'string') {
      const dot = value.$ref.indexOf('.');
      const stepId = dot < 0 ? value.$ref : value.$ref.slice(0, dot);
      const path = dot < 0 ? [] : value.$ref.slice(dot + 1).split('.');
      return pathGet(results.get(stepId), path);
    }
    if (Object.prototype.hasOwnProperty.call(value, '$find') && value.$find) {
      const { from, where, get } = value.$find;
      const rows = getFromCollection(from, results);
      if (!Array.isArray(rows)) return undefined;
      const hit = rows.find((row) => rowMatches(row, where, results, today, replayNowMs));
      return hit?.[get];
    }
    if (Object.prototype.hasOwnProperty.call(value, '$date')) {
      return dayOffset(today, Number(value.$date));
    }
    if (Object.prototype.hasOwnProperty.call(value, '$at')) {
      const time = value.time ?? '12:00:00';
      return `${dayOffset(today, Number(value.$at))}T${time}Z`;
    }
    if (Object.prototype.hasOwnProperty.call(value, '$iso')) {
      return new Date(replayNowMs + Number(value.$iso)).toISOString();
    }
    if (Object.prototype.hasOwnProperty.call(value, '$ms')) {
      return replayNowMs + Number(value.$ms);
    }
    if (Object.prototype.hasOwnProperty.call(value, '$fmt') && typeof value.$fmt === 'string') {
      return resolveFmt(value.$fmt, replayNowMs);
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveValue(v, results, today, replayNowMs);
    return out;
  }
  return value;
}

export function resolveArgs(args, results, today, replayNowMs) {
  return resolveValue(args, results, today, replayNowMs);
}

export class PlanRecorder {
  constructor({ today, literalIds = new Set(), recordingStartedMs = Date.now() }) {
    this.today = today;
    this.literalIds = literalIds;
    this.recordingStartedMs = recordingStartedMs;
    this.uuidToRef = new Map();
    this.results = new Map();
    this.steps = [];
    this._n = 0;
  }

  _nextId() {
    this._n += 1;
    return `s${this._n}`;
  }

  recordStep(meta, rawResult) {
    const id = this._nextId();
    const ctx = {
      today: this.today,
      literalIds: this.literalIds,
      uuidToRef: this.uuidToRef,
      recordingStartedMs: this.recordingStartedMs,
      results: this.results,
      steps: this.steps,
    };
    const args = substituteArgs(meta.args, ctx);
    const step = {
      id,
      kind: meta.kind,
      app: meta.app,
      name: meta.name,
      args,
    };
    if (meta.inbox) step.inbox = true;
    if (meta.kind === 'action' && meta.idem) step.idem = true;
    this.steps.push(step);
    this.results.set(id, rawResult);
    indexResult(rawResult, id, this.uuidToRef);
    return step;
  }

  toPlan() {
    return { version: 1, steps: this.steps };
  }

  writeFile(path) {
    writeFileSync(path, `${JSON.stringify(this.toPlan(), null, 2)}\n`);
  }
}

function stepNum(id) {
  const m = /^s(\d+)$/.exec(id);
  return m ? Number(m[1]) : NaN;
}

function stepIdFromFromPath(from) {
  return from.split('.')[0];
}

function auditLeaf(value, path, errors) {
  if (typeof value === 'string') {
    if (ISO_MS_RE.test(value)) errors.push(`absolute ISO-ms at ${path}`);
    if (/PV-\d{2}-/.test(value) && !value.includes('PV-{yy}-')) {
      errors.push(`PV year literal at ${path}`);
    }
    return;
  }
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1e12 && value < 1e13) {
    errors.push(`epoch-ms literal at ${path}`);
  }
}

/** Flags stale absolute timestamps and year-bound PV literals left in a recorded plan. */
export function auditRecordedPlan(plan) {
  const errors = [];
  const visit = (value, path) => {
    if (value && typeof value === 'object') {
      if (!Array.isArray(value)) {
        const keys = Object.keys(value);
        if (keys.length === 1 && (keys[0] === '$ms' || keys[0] === '$iso' || keys[0] === '$fmt'
          || keys[0] === '$ref' || keys[0] === '$date' || keys[0] === '$at' || keys[0] === '$find')) {
          if (keys[0] === '$find' && value.$find?.where) visit(value.$find.where, `${path}.$find.where`);
          return;
        }
      }
      if (Array.isArray(value)) value.forEach((v, i) => visit(v, `${path}[${i}]`));
      else for (const [k, v] of Object.entries(value)) visit(v, path ? `${path}.${k}` : k);
      return;
    }
    auditLeaf(value, path, errors);
  };
  visit(plan?.steps ?? [], 'steps');
  return errors;
}

/** Validate a recorded plan file: shape and every $ref targets an earlier step. */
export function validatePlan(plan) {
  const errors = [];
  if (plan?.version !== 1) errors.push('version must be 1');
  if (!Array.isArray(plan?.steps)) errors.push('steps must be an array');
  const steps = plan?.steps ?? [];
  const inboxOf = new Map(steps.map((s) => [s.id, !!s.inbox]));

  CLEAR_HEAD.forEach(([app, name], i) => {
    const step = steps[i];
    if (!step || step.kind !== 'action' || step.app !== app || step.name !== name) {
      errors.push(`step s${i + 1} must be ${app}.${name} (clear head)`);
    }
  });

  const checkRefs = (value, curStep, at) => {
    const curNum = stepNum(curStep.id);
    const curInbox = !!curStep.inbox;
    if (Array.isArray(value)) {
      value.forEach((v, i) => checkRefs(v, curStep, `${at}[${i}]`));
      return;
    }
    if (value && typeof value === 'object') {
      if (value.$ref) {
        const refStep = value.$ref.split('.')[0];
        const refN = stepNum(refStep);
        if (!Number.isFinite(refN) || refN >= curNum) {
          errors.push(`$ref ${value.$ref} at ${at} must point to an earlier step (current ${curStep.id})`);
        }
        if (!steps.some((s) => s.id === refStep)) {
          errors.push(`$ref ${value.$ref} at ${at} references unknown step`);
        } else if (!!inboxOf.get(refStep) !== curInbox) {
          errors.push(`$ref ${value.$ref} at ${at} crosses inbox boundary`);
        }
        return;
      }
      if (value.$find) {
        const fromStep = stepIdFromFromPath(value.$find.from ?? '');
        const refN = stepNum(fromStep);
        if (!Number.isFinite(refN) || refN >= curNum) {
          errors.push(`$find.from ${value.$find.from} at ${at} must point to an earlier step (current ${curStep.id})`);
        }
        if (!steps.some((s) => s.id === fromStep)) {
          errors.push(`$find.from ${value.$find.from} at ${at} references unknown step`);
        } else if (!!inboxOf.get(fromStep) !== curInbox) {
          errors.push(`$find.from ${value.$find.from} at ${at} crosses inbox boundary`);
        }
        if (value.$find.where) checkRefs(value.$find.where, curStep, `${at}.$find.where`);
        return;
      }
      for (const [k, v] of Object.entries(value)) checkRefs(v, curStep, `${at}.${k}`);
      return;
    }
  };
  steps.forEach((step, i) => {
    const n = stepNum(step.id);
    if (step.id !== `s${i + 1}`) errors.push(`step id ${step.id} out of order at index ${i}`);
    if (!step.kind || !['action', 'query'].includes(step.kind)) errors.push(`${step.id}: invalid kind`);
    if (!step.app || !step.name) errors.push(`${step.id}: missing app or name`);
    if (step.args === undefined) errors.push(`${step.id}: missing args`);
    checkRefs(step.args, step, `${step.id}.args`);
  });
  return errors;
}