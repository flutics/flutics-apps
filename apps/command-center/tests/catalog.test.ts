import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ORDER_TO_CASH_BPMN } from '../src/bpmn';
import { LEAVE_EVENT, STAGES, SUBS } from '../src/flow-data';
import { parseProcess } from '../src/process';

const catalog = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/catalog');
const asyncapi = fs.readFileSync(path.join(catalog, 'events.asyncapi.yaml'), 'utf8');

describe('catalog stays in sync with the UI', () => {
  it('embeds the BPMN file unchanged', () => {
    expect(ORDER_TO_CASH_BPMN).toBe(fs.readFileSync(path.join(catalog, 'processes/order-to-cash.bpmn'), 'utf8'));
  });

  it('lays the process out in five app lanes and maps every stage to a task', () => {
    const p = parseProcess();
    expect(p.lanes).toEqual(['sales', 'inventory', 'billing', 'production', 'shipping']);
    for (const s of STAGES) expect(p.nodes.find((n) => n.id === s.node)?.kind).toBe('task');
    expect(p.edges.filter((e) => e.event).map((e) => e.event)).toEqual([
      'sales.order_confirmed.v1', 'production.work_order_completed.v1', 'shipping.shipment_delivered.v1', 'billing.invoice_paid.v1',
    ]);
  });

  it('lists every subscription of the AsyncAPI file and nothing else', () => {
    const declared = [...asyncapi.matchAll(/\{ on: ([\w.]+),\s+consumer: ([\w-]+),\s+action: (\w+)/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`);
    expect(declared).toHaveLength(12);
    const slug = (name: string) => ({ 'Centro de comando': 'command-center', Estoque: 'inventory', Produção: 'production', Faturamento: 'billing', Vendas: 'sales', Expedição: 'shipping' })[name];
    expect(SUBS.map((s) => `${s.event} ${slug(s.consumer)} ${s.action}`).sort()).toEqual(declared.sort());
  });

  it('matches what the app manifests publish and subscribe', () => {
    const apps = path.join(catalog, '../../apps');
    const manifest = (slug: string) => fs.readFileSync(path.join(apps, slug, 'flutics.yaml'), 'utf8');
    const live = [...asyncapi.matchAll(/\{ on: ([\w.]+),\s+consumer: ([\w-]+),\s+action: (\w+)(.*)\}/g)].filter((m) => !m[4].includes('status: planned'));
    const declared = fs.readdirSync(apps).filter((a) => fs.existsSync(path.join(apps, a, 'flutics.yaml')))
      .flatMap((slug) => [...(manifest(slug).split('\nsubscribes:\n')[1] ?? '').matchAll(/- on: ([\w.]+)\n    action: (\w+)/g)].map((m) => `${m[1]} ${slug} ${m[2]}`));
    expect(declared.sort()).toEqual(live.map((m) => `${m[1]} ${m[2]} ${m[3]}`).sort());
    for (const [, event] of live) expect(manifest(event.split('.')[0])).toContain(`- type: ${event}\n`);
  });

  it('only leaves a stage through a published event', () => {
    for (const s of STAGES) if (s.key !== 'closed') expect(asyncapi).toContain(`  ${LEAVE_EVENT[s.key]}:`);
  });
});
