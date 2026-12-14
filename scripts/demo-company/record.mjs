// Plan substitution for demo record mode: refs to prior step results, relative dates, and replay resolve.
import { writeFileSync } from 'node:fs';
import { dayOffset } from './lib.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

export function atOffsetOf(value, today) {
  const m = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2})T12:00:00Z$/);
  if (!m) return null;
  const n = dateOffsetOf(m[1], today);
  return n == null ? null : n;
}

export function indexResult(result, stepId, uuidToRef) {
  walkJson(result, (v, path) => {
    if (!isUuid(v) || !path) return;
    if (!uuidToRef.has(v)) uuidToRef.set(v, `${stepId}.${path}`);
  });
}

export function substituteValue(value, { today, literalIds, uuidToRef }) {
  if (Array.isArray(value)) return value.map((v) => substituteValue(v, { today, literalIds, uuidToRef }));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = substituteValue(v, { today, literalIds, uuidToRef });
    return out;
  }
  if (typeof value !== 'string') return value;
  if (literalIds.has(value)) return value;
  const atN = atOffsetOf(value, today);
  if (atN != null) return { $at: atN };
  const dateN = dateOffsetOf(value, today);
  if (dateN != null) return { $date: dateN };
  const ref = uuidToRef.get(value);
  if (ref) return { $ref: ref };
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

export function resolveValue(value, results, today) {
  if (Array.isArray(value)) return value.map((v) => resolveValue(v, results, today));
  if (value && typeof value === 'object') {
    if (Object.prototype.hasOwnProperty.call(value, '$ref') && typeof value.$ref === 'string') {
      const dot = value.$ref.indexOf('.');
      const stepId = dot < 0 ? value.$ref : value.$ref.slice(0, dot);
      const path = dot < 0 ? [] : value.$ref.slice(dot + 1).split('.');
      return pathGet(results.get(stepId), path);
    }
    if (Object.prototype.hasOwnProperty.call(value, '$date')) {
      return dayOffset(today, Number(value.$date));
    }
    if (Object.prototype.hasOwnProperty.call(value, '$at')) {
      return `${dayOffset(today, Number(value.$at))}T12:00:00Z`;
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveValue(v, results, today);
    return out;
  }
  return value;
}

export function resolveArgs(args, results, today) {
  return resolveValue(args, results, today);
}

export class PlanRecorder {
  constructor({ today, literalIds = new Set() }) {
    this.today = today;
    this.literalIds = literalIds;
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
    const ctx = { today: this.today, literalIds: this.literalIds, uuidToRef: this.uuidToRef };
    const args = substituteArgs(meta.args, ctx);
    const step = {
      id,
      kind: meta.kind,
      app: meta.app,
      name: meta.name,
      args,
    };
    if (meta.kind === 'action') {
      if (meta.idem) step.idem = true;
      if (meta.inbox) step.inbox = true;
    }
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

/** Validate a recorded plan file: shape and every $ref targets an earlier step. */
export function validatePlan(plan) {
  const errors = [];
  if (plan?.version !== 1) errors.push('version must be 1');
  if (!Array.isArray(plan?.steps)) errors.push('steps must be an array');
  const steps = plan?.steps ?? [];
  const stepNum = (id) => {
    const m = /^s(\d+)$/.exec(id);
    return m ? Number(m[1]) : NaN;
  };
  const checkRefs = (value, curNum, at) => {
    if (Array.isArray(value)) {
      value.forEach((v, i) => checkRefs(v, curNum, `${at}[${i}]`));
      return;
    }
    if (value && typeof value === 'object') {
      if (value.$ref) {
        const refStep = value.$ref.split('.')[0];
        const refN = stepNum(refStep);
        if (!Number.isFinite(refN) || refN >= curNum) {
          errors.push(`$ref ${value.$ref} at ${at} must point to an earlier step (current s${curNum})`);
        }
        if (!steps.some((s) => s.id === refStep)) {
          errors.push(`$ref ${value.$ref} at ${at} references unknown step`);
        }
        return;
      }
      for (const [k, v] of Object.entries(value)) checkRefs(v, curNum, `${at}.${k}`);
      return;
    }
  };
  steps.forEach((step, i) => {
    const n = stepNum(step.id);
    if (step.id !== `s${i + 1}`) errors.push(`step id ${step.id} out of order at index ${i}`);
    if (!step.kind || !['action', 'query'].includes(step.kind)) errors.push(`${step.id}: invalid kind`);
    if (!step.app || !step.name) errors.push(`${step.id}: missing app or name`);
    if (step.args === undefined) errors.push(`${step.id}: missing args`);
    checkRefs(step.args, n, `${step.id}.args`);
  });
  return errors;
}