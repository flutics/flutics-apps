import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NODES } from '../src/data';

const apps = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = (app: string) => fs.readFileSync(path.join(apps, app, 'flutics.yaml'), 'utf8');
const own = manifest('command-center');

const groups = (expr: string) => new Set([...expr.matchAll(/has_group\('([\w-]+)'\)/g)].map((m) => m[1]!));

/** Groups that can read every table behind an export, taken from the exporter's manifest. */
function readers(exportName: string) {
  const app = own.match(new RegExp(`^  - ([\\w-]+)\\.${exportName}$`, 'm'))![1]!;
  const src = manifest(app);
  const body = src.slice(src.indexOf(`\n  - name: ${exportName}\n`)).split('    columns:')[0]!;
  const tables = [...body.matchAll(/\b(?:from|join) (\w+)/g)].map((m) => m[1]!);
  const sets = tables.map((t) => groups(src.slice(src.indexOf(`\n  ${t}:\n`)).match(/\n      select: "(.*)"/)![1]!));
  return [...sets[0]!].filter((g) => sets.every((s) => s.has(g))).sort();
}

describe('access guards match the exporters', () => {
  const health = [...own.matchAll(/select '(\w+)' as slug[^\n]*\n\s+from \(select (.*) as ok\) v\n\s+left join lateral area_health_of\('(\w+)'\) h/g)];

  it('reads one health export per area', () => {
    expect(health.map((m) => m[1]).sort()).toEqual(NODES.map((n) => n.slug).sort());
  });

  it.each(health.map((m) => [m[1]!, m[2]!, m[3]!]))('%s shows no access instead of zero', (_, guard, name) => {
    expect([...groups(guard)].sort()).toEqual(readers(name));
  });

  it.each([['production', 'order_progress_v1'], ['shipping', 'order_shipments_v1']])('pipeline %s guard', (alias, name) => {
    const guard = own.match(new RegExp(`([^\\n]*) as ${alias}[,)]`))![1]!;
    expect([...groups(guard)].sort()).toEqual(readers(name));
  });

  it('shows pipeline orders to everyone who sees sales health, even without account access', () => {
    expect(manifest('sales')).toContain('from sales_orders o left join accounts a');
    const sales = groups(health.find((m) => m[1] === 'sales')![2]!);
    const src = manifest('sales');
    const orders = groups(src.slice(src.indexOf('\n  sales_orders:\n')).match(/\n      select: "(.*)"/)![1]!);
    expect([...sales].sort()).toEqual([...orders].sort());
  });

  const stationBlock = () => own.slice(own.indexOf('- id: station_volume'), own.indexOf('- id: missing_pieces_alerts'));
  const stationGuard = (alias: string) => [...groups(stationBlock().match(new RegExp(`(has_group[^\\n]+) as ${alias}`))![1]!)].sort();

  const stationGuards: [string, () => string[]][] = [
    ['leads_ok', () => readers('funnel_leads_v2')],
    ['threads_ok', () => readers('funnel_threads_v2')],
    ['opps_ok', () => readers('funnel_opportunities_v1')],
    ['orders_ok', () => readers('orders_v1')],
    ['invoices_ok', () => readers('funnel_invoiced_v1')],
    ['production_ok', () => readers('order_progress_v1')],
    ['shipping_ok', () => readers('order_shipments_v1')],
    ['req_ok', () => readers('funnel_requirements_v2')],
    ['res_ok', () => readers('funnel_reservations_v1')],
    ['items_ok', () => readers('funnel_items_v1')],
  ];

  it.each(stationGuards)('station_volume guard %s', (alias, expected) => {
    expect(stationGuard(alias)).toEqual(expected().sort());
  });

  it.each([['billing', 'orders_ok and g.invoices_ok'], ['production', 'orders_ok and g.production_ok'], ['shipping', 'orders_ok and g.shipping_ok']] as const)(
    'station %s combines order access with its area',
    (slug, expr) => {
      expect(stationBlock()).toContain(`select '${slug}', g.${expr}`);
    },
  );

  const alertsBlock = () => own.slice(own.indexOf('- id: missing_pieces_alerts'), own.indexOf('\n    rate_limit', own.indexOf('- id: missing_pieces_alerts')));

  it.each(stationGuards.filter(([alias]) => ['orders_ok', 'production_ok', 'req_ok', 'res_ok', 'items_ok'].includes(alias)))(
    'missing_pieces_alerts guard %s',
    (alias, expected) => {
      expect([...groups(alertsBlock().match(new RegExp(`(has_group[^\\n]+) as ${alias}`))![1]!)].sort()).toEqual(expected().sort());
    },
  );

  it('counts a shortage against the full requirement, capped at what is still open', () => {
    expect(alertsBlock()).toContain('least(r.qty_open, greatest(r.qty_required - coalesce(rv.qty, 0), 0))');
  });

  it('reads delivered from the order status, not from shipments', () => {
    expect(stationBlock()).toContain("select 'delivered', g.orders_ok,");
    expect(stationBlock()).toContain("from orders_v1 where status in ('delivered', 'closed')");
  });

  it('shows alerts only when every read behind them is allowed', () => {
    expect(stationBlock()).toContain('(g.orders_ok and g.production_ok and g.req_ok and g.res_ok and g.items_ok) from g');
    expect(alertsBlock()).toContain('orders_ok and production_ok and req_ok and res_ok and items_ok as alerts_ok');
  });

  it('deduplicates Em contato by person_key across leads and threads', () => {
    expect(stationBlock()).toContain('funnel_leads_v2');
    expect(stationBlock()).toContain('funnel_threads_v2');
    expect(stationBlock()).toContain('count(distinct u.person_key)');
  });

  it('skips delivered orders in production counts and missing-piece alerts', () => {
    expect(stationBlock()).toContain("o.status not in ('draft', 'cancelled', 'closed', 'delivered')");
    expect(alertsBlock()).toContain("o.status not in ('draft', 'cancelled', 'closed', 'delivered')");
  });
});

describe('stored rules', () => {
  it('seeds one central rule per area', () => {
    const seeded = [...own.matchAll(/^          \('(\w+)', '[^']+', '[^']+'\)/gm)].map((m) => m[1]);
    expect(seeded).toEqual(NODES.map((n) => n.slug));
  });

  it('lets only administrators change them', () => {
    expect(own).toMatch(/- id: save_rule\n(?:.*\n)*?    require: ops-admin\n/);
    expect(own).toMatch(/rules:\n(?:.*\n)*?      insert: "has_group\('ops-admin'\)"\n      update: "has_group\('ops-admin'\)"\n      delete: "false"/);
  });
});
