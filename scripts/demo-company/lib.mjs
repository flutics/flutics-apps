// Thin CLI client: the demo script may only reach the suite through `flutics action|query`.
// No HTTP, no SQL. Handles expired sessions, rate limits and the plain pagination of queries.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'; // UUID v5 DNS namespace, fixed on purpose.

/** Stable UUID for a demo key. Never includes a date, so reruns address the same rows. */
export function uid(key) {
  const h = createHash('sha1').update(NAMESPACE).update(':').update(key).digest();
  const b = Buffer.from(h.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const x = b.toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The server limits each action per caller per minute; stay just under the lowest declared rates.
const ACTION_RATES = {
  'sales.confirm_order': 30,
  'sales.create_work_orders': 30,
  'sales.reserve_order': 30,
  'sales.save_quote': 60,
  'sales.save_product': 30,
  'billing.import_client_from_sales': 30,
  'inventory.generate_purchase_drafts': 30,
  'inventory.approve_purchase_draft': 30,
  'inventory.send_purchase_draft': 20,
  'inventory.receive_draft_line': 60,
  'inventory.post_movement': 120,
  'marketing.record_channel_metrics': 120,
  'production.log_time': 120,
  'production.report_output': 120,
  'production.release_work_order': 120,
  'production.start_work_order': 120,
  'production.send_to_qc': 120,
  'production.complete_work_order': 120,
};
const DEFAULT_RATE = 55;

function spawnRun(bin, args, env, input, timeoutMs = 180000) {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out, err: String(e) }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code: timedOut ? -2 : code, out, err: timedOut ? 'timeout' : err }); });
    child.stdin.end(input ?? '');
  });
}

export class Cli {
  constructor(workspace) {
    this.bin = process.env.FLUTICS_CLI || 'flutics';
    this.workspace = workspace;
    this.env = { ...process.env };
    this.calls = new Map();
    this.loginPromise = null;
  }

  async login() {
    if (this.loginPromise) return this.loginPromise;
    this.loginPromise = (async () => {
      const url = process.env.FLUTICS_URL;
      const email = process.env.FLUTICS_EMAIL;
      const file = process.env.FLUTICS_PASSWORD_FILE;
      if (!url || !email || !file) {
        throw new Error('A sessão da CLI expirou. Faça `flutics login` de novo e rode o script outra vez, ' +
          'ou defina FLUTICS_URL, FLUTICS_EMAIL e FLUTICS_PASSWORD_FILE para o script entrar sozinho.');
      }
      const password = readFileSync(file, 'utf8').replace(/\r?\n$/, '');
      const res = await spawnRun(this.bin, ['login', '--url', url, '--email', email, '--workspace', this.workspace, '--password-stdin'], this.env, password);
      if (res.code !== 0) throw new Error(`Falha ao entrar na CLI: ${(res.err || res.out).trim()}`);
      // A stale FLUTICS_TOKEN in the environment would override the fresh session.
      delete this.env.FLUTICS_TOKEN;
      return res;
    })().finally(() => { this.loginPromise = null; });
    return this.loginPromise;
  }

  async waitRate(key) {
    const limit = key.startsWith('query.') ? 110 : ACTION_RATES[key] ?? DEFAULT_RATE;
    for (;;) {
      const now = Date.now();
      const times = (this.calls.get(key) ?? []).filter((t) => now - t < 60000);
      this.calls.set(key, times);
      if (times.length < limit) {
        times.push(now);
        return;
      }
      await sleep(Math.max(500, 60000 - (now - times[0])));
    }
  }

  async run(args, { input, idem = false, actionKey } = {}) {
    let last = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      if (actionKey) await this.waitRate(actionKey);
      const res = await spawnRun(this.bin, args, this.env, input);
      if (res.code === 0) {
        try { return JSON.parse(res.out); } catch { return {}; }
      }
      last = `${res.err}\n${res.out}`.trim();
      if (/401|unauthorized|expired|not logged in/i.test(last)) { await this.login(); continue; }
      if (/429|rate limit/i.test(last)) { await sleep(15000); continue; }
      if (idem && /409|duplicate|conflict/i.test(last)) return null;
      throw new Error(`flutics ${args.slice(0, 3).join(' ')} falhou:\n${last}`);
    }
    throw new Error(`flutics ${args.slice(0, 3).join(' ')} falhou depois de novas tentativas:\n${last}`);
  }

  async query(app, id, args = {}) {
    const res = await this.run([ 'query', app, id, '--workspace', this.workspace, '--args', JSON.stringify(args) ], { actionKey: `query.${app}.${id}` });
    return res.rows ?? [];
  }

  async action(app, id, args = {}, { idem = false } = {}) {
    const res = await this.run([ 'action', app, id, '--workspace', this.workspace, '--args', JSON.stringify(args) ], { idem, actionKey: `${app}.${id}` });
    return res?.rows?.[0] ?? res ?? null;
  }

  /** Pages a query that exposes limit/offset. */
  async queryAll(app, id, args = {}, { limit = 200, offsetKey = 'offset', limitKey = 'limit' } = {}) {
    const rows = [];
    for (let offset = 0; ; offset += limit) {
      const page = await this.query(app, id, { ...args, [limitKey]: limit, [offsetKey]: offset });
      rows.push(...page);
      if (page.length < limit) return rows;
    }
  }
}

/** Runs async tasks with a small concurrency window; rate limits still apply per action. */
export async function mapPool(items, worker, concurrency = 4) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await worker(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export function dayOffset(today, days) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isDuplicate(err) {
  return /409|duplicate|conflict/i.test(String(err?.message ?? err));
}

/** CLI wrapper that records every action/query into a replay plan (see record.mjs). */
export class RecordingCli extends Cli {
  constructor(workspace, recorder) {
    super(workspace);
    this.recorder = recorder;
  }

  async query(app, id, args = {}) {
    const res = await this.run(
      ['query', app, id, '--workspace', this.workspace, '--args', JSON.stringify(args)],
      { actionKey: `query.${app}.${id}` },
    );
    this.recorder.recordStep({ kind: 'query', app, name: id, args, inbox: app === 'inbox' }, res);
    return res.rows ?? [];
  }

  async action(app, id, args = {}, { idem = false } = {}) {
    const res = await this.run(
      ['action', app, id, '--workspace', this.workspace, '--args', JSON.stringify(args)],
      { idem, actionKey: `${app}.${id}` },
    );
    this.recorder.recordStep(
      { kind: 'action', app, name: id, args, idem, inbox: app === 'inbox' },
      res,
    );
    return res?.rows?.[0] ?? res ?? null;
  }

  async queryAll(app, id, args = {}, opts = {}) {
    const rows = [];
    const { limit = 200, offsetKey = 'offset', limitKey = 'limit' } = opts;
    for (let offset = 0; ; offset += limit) {
      const page = await this.query(app, id, { ...args, [limitKey]: limit, [offsetKey]: offset });
      rows.push(...page);
      if (page.length < limit) return rows;
    }
  }
}
