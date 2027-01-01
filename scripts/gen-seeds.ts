// Writes the demo seed SQL of every app from apps/seed-fixture.ts into the yaml files, between the
// `-- seed:begin` and `-- seed:end` markers. Run `node scripts/gen-seeds.ts` after editing the fixture;
// `node scripts/gen-seeds.ts --check` fails when a yaml is out of date (CI runs it through vitest).
import fs from 'node:fs';
import path from 'node:path';
import * as f from '../apps/seed-fixture.ts';

const q = (s: string | null | undefined) => (s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
// Token {PV:n} / {OR:n} inside a text becomes the order / quote number of the install year.
const txt = (s: string) => q(s).replace(/\{(PV|OR):(\d+)\}/g, (_m, k, n) => `' || '${k}-' || v_yy || '-${String(n).padStart(4, '0')}' || '`);
const ts = (d: number, h = 10) => `least(now(), date_trunc('day', now()) + make_interval(days => ${d}, hours => ${h}))`;
const at = (d: number, h = 10) => `(date_trunc('day', now()) + make_interval(days => ${d}, hours => ${h}))`; // may lie in the future (planned activities)
const dt = (d: number) => `(current_date + (${d}))`;
const num = (n: number) => String(n);
const PV = (n: number) => `'PV-' || v_yy || '-${String(n).padStart(4, '0')}'`;
const PVseed = (n: number, orderId: string) =>
  `'PV-' || v_yy || '-' || lpad((case when exists (select 1 from {schema}.sales_orders o where o.deleted_at is null and o.number = 'PV-' || v_yy || '-${String(n).padStart(4, '0')}' and o.id <> '${orderId}'::uuid) then nextval('{schema}.seq_pv') else ${n} end)::text, 4, '0')`;
const OR = (n: number) => `'OR-' || v_yy || '-${String(n).padStart(4, '0')}'`;
// Demo quote numbers use OR-YY-000n; if a live quote already took that number, take the next seq slot instead.
const ORseed = (n: number, quoteId: string) =>
  `'OR-' || v_yy || '-' || lpad((case when exists (select 1 from {schema}.quotes q where q.deleted_at is null and q.number = 'OR-' || v_yy || '-${String(n).padStart(4, '0')}' and q.id <> '${quoteId}'::uuid) then nextval('{schema}.seq_or') else ${n} end)::text, 4, '0')`;
const NF = (n: number) => `'NF-' || v_yy || '-${String(n).padStart(4, '0')}'`;
const seqTo = (name: string, n: number) => `perform setval('{schema}.${name}', greatest((select last_value from {schema}.${name}), ${n}));`;
const fn = (name: string, body: string, decl = '') => `create or replace function {schema}.${name}() returns boolean
language plpgsql security definer set search_path = {schema}, flutics_rt, public as $seed$
declare v_yy text := to_char(now(), 'YY');${decl}
begin
${body}
end;
$seed$;`;
const done = (v = f.SEED_VERSION) => `insert into {schema}.settings (singleton, demo_mode, seed_version) values ('main', true, ${v})
on conflict (singleton) where deleted_at is null do update set demo_mode = true, seed_version = ${v};`;

const acc = (n: number) => f.accounts[n - 1];
const orderOf = (n: number) => f.orders[n - 1];
// Earliest business event of an account: its master data is created just before.
const firstDay = (a: number) =>
  Math.min(...f.leads.filter((l) => l.converted === a).map((l) => l.day), ...f.opps.filter((o) => o.acc === a).map((o) => o.day), ...f.orders.filter((o) => o.acc === a).map((o) => o.created)) - 2;
const orderStatusIdx = ['draft', 'confirmed', 'in_fulfillment', 'shipped', 'delivered', 'closed'];

// ---------------- Sales ----------------
function sales() {
  const o: string[] = [];
  o.push(`perform set_config('sales.dup_ok', '1', true);`);
  o.push(`if exists (select 1 from {schema}.accounts where id = '${f.accId(1)}' and deleted_at is null) then return true; end if;`);
  o.push(`if exists (select 1 from {schema}.accounts where id = '${f.accId(1)}') then perform {schema}.vendas_purge_sample(); end if;`);
  o.push(`insert into {schema}.settings (singleton, currency, locale, timezone, quote_validity_days) values ('main', 'BRL', 'pt-BR', 'America/Sao_Paulo', 15)
on conflict (singleton) where deleted_at is null do update set currency = excluded.currency, quote_validity_days = excluded.quote_validity_days;`);
  o.push(`insert into {schema}.accounts (id, kind, legal_name, trade_name, segment, status, tax_id_type, tax_id, payment_terms, created_at, updated_at) values
${f.accounts.map((a) => `  ('${f.accId(a.n)}', 'company', ${q(a.legal)}, ${q(a.trade)}, '${a.segment}', 'active', 'cnpj', ${q(a.taxId)}, ${q(a.terms)}, ${ts(firstDay(a.n), 9)}, ${ts(firstDay(a.n), 9)})`).join(',\n')}
on conflict (id) do nothing;`);
  o.push(`insert into {schema}.contacts (id, full_name, email, phone, job_title, instagram_handle, whatsapp, created_at, updated_at) values
${f.contacts.map((c) => { const d = firstDay(c.links[0][0]); return `  ('${f.contactId(c.n)}', ${q(c.name)}, ${q(c.email)}, ${q(c.phone)}, ${q(c.title)}, ${q(c.insta)}, ${q(c.phone)}, ${ts(d, 9)}, ${ts(d, 9)})`; }).join(',\n')}
on conflict (id) do nothing;`);
  o.push(`insert into {schema}.account_contacts (account_id, contact_id, role, is_primary) values
${f.contacts.flatMap((c) => c.links.map(([a, r, p]) => `  ('${f.accId(a)}', '${f.contactId(c.n)}', '${r}', ${p})`)).join(',\n')};`);
  o.push(`insert into {schema}.addresses (account_id, kind, line1, city, region, postal_code, country, is_default) values
${f.accounts.map((a) => `  ('${f.accId(a.n)}', 'shipping', ${q(a.street)}, ${q(a.city)}, '${a.uf}', ${q(a.cep)}, 'BR', true)`).join(',\n')};`);
  o.push(`insert into {schema}.products (id, code, name, family, finish, make_policy, list_price_minor, currency, status, bom_revision, inventory_item_id, stocked) values
${f.products.map((p) => `  ('${f.productId(p.n)}', ${q(p.code)}, ${q(p.name)}, ${q(p.family)}, ${q(p.finish)}, '${p.policy}', ${p.price}, 'BRL', 'active', 1, '${f.itemId(f.itemBySku(p.code).n)}', false)`).join(',\n')}
on conflict (id) do nothing;`);
  // Every product is priced on top of the Inventory item with the same SKU; make products still explode their BOM.
  o.push(`insert into {schema}.bom_lines (product_id, component_item_id, qty_per, uom, scrap_pct, revision) values
${Object.entries(f.bom).flatMap(([code, ls]) => ls.map(([sku, per, scrap]) => `  ('${f.productId(f.product(code).n)}', '${f.itemId(f.itemBySku(sku).n)}', ${per}, '${f.itemBySku(sku).uom}', ${scrap}, 1)`)).join(',\n')};`);
  o.push(
    `perform setval('{schema}.seq_pv', greatest((select last_value from {schema}.seq_pv), coalesce((select max(split_part(number, '-', 3)::int) from {schema}.sales_orders where deleted_at is null and number ~ ('^PV-' || v_yy || '-[0-9]{1,9}$')), 0), 10));`,
    `perform setval('{schema}.seq_or', greatest((select last_value from {schema}.seq_or), coalesce((select max(split_part(number, '-', 3)::int) from {schema}.quotes where deleted_at is null and number ~ ('^OR-' || v_yy || '-[0-9]{1,9}$')), 0), 11));`,
  );
  // Leads, then the deals they became.
  o.push(`insert into {schema}.opportunities (id, title, account_id, contact_id, stage, value_minor, currency, expected_close, probability, source, lost_reason, stage_changed_at, created_at, updated_at) values
${f.opps.map((p) => `  ('${f.oppId(p.n)}', ${q(p.title)}, '${f.accId(p.acc)}', '${f.contactId(p.contact)}', '${p.stage}', ${f.oppValue(p)}, 'BRL', ${dt(p.closeDay)}, ${p.probability}, '${p.source}', ${q(p.lost)}, ${ts(p.stage === 'won' || p.stage === 'lost' ? p.closeDay : p.day, 11)}, ${ts(p.day, 11)}, ${ts(p.day, 11)})`).join(',\n')}
on conflict (id) do nothing;`);
  o.push(`insert into {schema}.leads (id, company, contact_name, contact_role, email, phone, source, status, interest, est_value_minor, score, next_step, converted_account_id, converted_opportunity_id, created_at, updated_at) values
${f.leads.map((l) => {
    const opp = l.converted ? f.opps.find((p) => p.acc === l.converted && p.stage === 'won') : undefined;
    return `  ('${f.uid('1ead', l.n)}', ${q(l.company)}, ${q(l.contact)}, ${q(l.role)}, ${q(l.email)}, ${q(l.phone)}, '${l.source}', '${l.status}', ${q(l.interest)}, ${l.value}, ${l.score}, ${q(l.next)}, ${l.converted ? `'${f.accId(l.converted)}'` : 'null'}, ${opp ? `'${f.oppId(opp.n)}'` : 'null'}, ${ts(l.day, 9)}, ${ts(l.day, 9)})`;
  }).join(',\n')};`);
  // Quotes: lines go in while the quote is a draft, then the status moves (the line trigger refuses lines otherwise).
  for (const qt of f.quotes) {
    o.push(`if not exists (select 1 from {schema}.quotes where id = '${f.quoteId(qt.n)}') then
insert into {schema}.quotes (id, number, account_id, contact_id, opportunity_id, status, valid_until, currency, notes, created_at, updated_at)
values ('${f.quoteId(qt.n)}', ${ORseed(qt.n, f.quoteId(qt.n))}, '${f.accId(qt.acc)}', '${f.contactId(qt.contact)}', '${f.oppId(qt.opp)}', 'draft', ${dt(qt.day + qt.validDays)}, 'BRL', ${q(qt.notes ?? null)}, ${ts(qt.day)}, ${ts(qt.day)});
insert into {schema}.quote_lines (id, quote_id, line_no, product_id, description, qty, unit_price_minor, discount_bp) values
${qt.lines.map((l, i) => `  ('${f.quoteLineId(qt.n, i + 1)}', '${f.quoteId(qt.n)}', ${i + 1}, '${f.productId(f.product(l.code).n)}', ${q(f.product(l.code).finish)}, ${l.qty}, ${f.product(l.code).price}, ${l.discountBp ?? 0})`).join(',\n')};
update {schema}.quotes set status = '${qt.status}' where id = '${f.quoteId(qt.n)}';
end if;`);
  }
  // Orders walk the same status ladder the app does, so triggers build requirements, stamps and delivery roll-ups.
  const paid = (n: number) => f.invoices.find((i) => i.order === n);
  for (const od of f.orders) {
    const idx = orderStatusIdx.indexOf(od.status);
    const id = f.orderId(od.n);
    const a = acc(od.acc);
    o.push(`insert into {schema}.sales_orders (id, number, account_id, quote_id, status, currency, promised_date, payment_terms, ship_to, created_at, updated_at)
values ('${id}', ${PVseed(od.n, id)}, '${f.accId(od.acc)}', ${od.quote ? `'${f.quoteId(od.quote)}'` : 'null'}, 'draft', 'BRL', ${dt(od.promised)}, ${q(a.terms)}, ${q(JSON.stringify({ line1: a.street, city: a.city, region: a.uf, postal_code: a.cep })) }::json, ${ts(od.created)}, ${ts(od.created)});
insert into {schema}.sales_order_lines (id, order_id, line_no, product_id, description, qty, unit_price_minor, discount_bp, promised_date) values
${od.lines.map((l, i) => `  ('${f.orderLineId(od.n, i + 1)}', '${id}', ${i + 1}, '${f.productId(f.product(l.code).n)}', ${q(f.product(l.code).finish)}, ${l.qty}, ${f.product(l.code).price}, ${l.discountBp ?? 0}, ${dt(od.promised)})`).join(',\n')};`);
    if (idx >= 1) o.push(`update {schema}.sales_orders set status = 'confirmed', revision = 1, reservation_state = '${f.reservationState(od.n)}' where id = '${id}';`);
    if (idx >= 2) o.push(`update {schema}.sales_orders set status = 'in_fulfillment' where id = '${id}';`);
    if (idx >= 3) o.push(`update {schema}.sales_orders set status = 'shipped' where id = '${id}';`);
    if (idx >= 4) {
      o.push(`insert into {schema}.deliveries (order_line_id, qty, delivered_on, received_by) values
${od.lines.map((l, i) => `  ('${f.orderLineId(od.n, i + 1)}', ${l.qty}, ${dt(od.deliveredDay!)}, ${q(f.contacts.find((c) => c.links[0][0] === od.acc)!.name)})`).join(',\n')};`);
    }
    if (idx >= 5) o.push(`update {schema}.sales_orders set status = 'closed' where id = '${id}';`);
    if (idx >= 1) {
      // Business timestamps last: the status triggers above stamped "now", the demo wants the real timeline.
      const sets = [`confirmed_at = ${ts(od.confirmed!)}`];
      if (f.reservationState(od.n) === 'full') sets.push(`reserved_at = ${ts(od.confirmed! + 1)}`);
      if (idx >= 3) sets.push(`shipped_at = ${ts(od.shippedDay!, 14)}`);
      if (idx >= 4) sets.push(`delivered_at = ${ts(od.deliveredDay!, 15)}`);
      if (idx >= 5) sets.push(`paid_at = ${ts(od.closedDay!, 12)}`);
      o.push(`update {schema}.sales_orders set ${sets.join(', ')} where id = '${id}';`);
      if (idx >= 4) o.push(`update {schema}.sales_order_lines set delivered_at = ${ts(od.deliveredDay!, 15)} where order_id = '${id}';`);
    }
    const inv = paid(od.n);
    const payments = inv ? inv.installments.filter((i) => i.paidDay !== null) : [];
    if (payments.length) {
      const amounts = f.installmentAmounts(inv!);
      const total = amounts.filter((_, x) => inv!.installments[x].paidDay !== null).reduce((s, v) => s + v, 0);
      o.push(`perform {schema}.sales_set_order_payment('${id}', ${total}, ${ts(Math.max(...payments.map((p) => p.paidDay!)), 12)}, ${payments.length});`);
    }
  }
  o.push(`insert into {schema}.activities (account_id, contact_id, opportunity_id, kind, subject, notes, due_at, done_at) values
  ('${f.accId(1)}', '${f.contactId(10)}', '${f.oppId(11)}', 'visit', 'Visita técnica novo restaurante', 'Conferir pé-direito e pontos elétricos', ${at(3)}, null),
  ('${f.accId(2)}', '${f.contactId(9)}', '${f.oppId(10)}', 'call', 'Fechar reposição de kits LED', 'Confirmar volume com o financeiro', ${at(2)}, null),
  ('${f.accId(4)}', '${f.contactId(4)}', '${f.oppId(12)}', 'email', 'Enviar catálogo da segunda coleção', null, ${at(5)}, null),
  ('${f.accId(5)}', '${f.contactId(5)}', '${f.oppId(13)}', 'note', 'Perdido por preço', 'Concorrente ofereceu 12% abaixo', ${ts(-15)}, ${ts(-15)});`);
  o.push(done());
  // sample_at is the legacy clear marker; the new rows are backdated, so clear uses sales_demo_ids() instead.
  o.push(`perform {schema}.sales_seed_fixed_costs();`);
  o.push(`update {schema}.settings set sample_at = now() where singleton = 'main' and deleted_at is null;`);
  o.push('return true;');
  return fn('vendas_seed_sample', o.join('\n'));
}

const salesIds = () => {
  const L = (xs: string[]) => xs.map((x) => `'${x}'`).join(',');
  return {
    accounts: L(f.accounts.map((a) => f.accId(a.n))), contacts: L(f.contacts.map((c) => f.contactId(c.n))), products: L(f.products.map((p) => f.productId(p.n))),
    opps: L(f.opps.map((p) => f.oppId(p.n))), leads: L(f.leads.map((l) => f.uid('1ead', l.n))), quotes: L(f.quotes.map((x) => f.quoteId(x.n))), orders: L(f.orders.map((x) => f.orderId(x.n))),
  };
};
// Which rows of each table belong to a demo parent ($1 = the fixture ids).
const DEMO_CHILD = `case v_tbl
        when 'sales_order_lines' then 'order_id = any($1)' when 'sales_orders' then 'false' when 'quote_lines' then 'quote_id = any($1)'
        when 'deliveries' then 'order_line_id in (select id from {schema}.sales_order_lines where order_id = any($1))'
        when 'order_events' then 'order_id = any($1)' when 'order_emails' then 'order_id = any($1)' when 'order_line_requirements' then 'order_id = any($1)' when 'order_payments' then 'sales_order_id = any($1)'
        when 'activities' then 'account_id = any($1)' when 'account_contacts' then 'account_id = any($1)' when 'addresses' then 'account_id = any($1)'
        when 'bom_lines' then 'product_id = any($1)' else 'false' end`;
function salesClear() {
  const i = salesIds();
  return `create or replace function {schema}.vendas_clear_sample() returns boolean
language plpgsql security definer set search_path = {schema}, flutics_rt, public as $clear$
declare v_tbl text; v_id uuid; v_ids uuid[];
begin
  -- Demo rows are the fixture ids; rows people created (or demo rows real data still points at) stay.
  v_ids := array[${i.accounts},${i.contacts},${i.products},${i.opps},${i.leads},${i.quotes},${i.orders}]::uuid[];
  -- Allocations of the demo fixed costs (same period and kind) go with them; finance re-runs metrics.cost_run for real costs.
  with gone as (
    delete from {schema}.cost_entries ce
    where ce.kind in ('fixed', 'overhead') and exists (
      select 1 from {schema}.fixed_costs fc
      where fc.deleted_at is null and fc.period = ce.period and fc.kind = ce.kind
        and fc.created_at = (select sample_at from {schema}.settings where singleton = 'main' and deleted_at is null))
    returning ce.run_id
  )
  delete from {schema}.cost_runs cr
  where cr.run_id in (select run_id from gone) and not exists (select 1 from {schema}.cost_entries ce where ce.run_id = cr.run_id);
  foreach v_tbl in array array['deliveries','order_events','order_line_requirements','order_payments','sales_order_lines','sales_orders',
    'quote_lines','quotes','activities','leads','opportunities','account_contacts','addresses','bom_lines','contacts','accounts','products','fixed_costs'] loop
    for v_id in execute format('select id from {schema}.%I where deleted_at is null and (id = any($1) or created_at = (select sample_at from {schema}.settings where singleton = ''main'' and deleted_at is null) or %s)', v_tbl,
      ${DEMO_CHILD}) using v_ids loop
      begin
        execute format('delete from {schema}.%I where id = $1', v_tbl) using v_id;
      exception when foreign_key_violation then null;
      end;
    end loop;
  end loop;
  delete from {schema}.line_facts lf
  where not exists (select 1 from {schema}.sales_order_lines l where l.id = lf.order_line_id and l.deleted_at is null);
  insert into {schema}.settings (singleton, demo_mode) values ('main', false)
  on conflict (singleton) where deleted_at is null do update set demo_mode = false, sample_at = null;
  return true;
end; $clear$;`;
}

// Loading the sample again after a clear: the archived demo rows still hold the fixture ids. Drop them, except
// those some other record still points at: customers, contacts, products and deals come back to life, a quote
// stays archived and the seed skips it. Lines, addresses, notes and events that hang on a demo record go with it.
function salesPurge() {
  const i = salesIds();
  return `create or replace function {schema}.vendas_purge_sample() returns boolean
language plpgsql security definer set search_path = {schema}, flutics_rt, public as $purge$
declare v_tbl text; v_id uuid; v_fk record; v_used boolean;
  v_ids uuid[] := array[${i.accounts},${i.contacts},${i.products},${i.opps},${i.leads},${i.quotes},${i.orders}]::uuid[];
begin
  perform {schema}.vendas_clear_sample();
  -- E-mails of demo orders are not part of the clear; archive them so the loop below can drop them.
  delete from {schema}.order_emails where deleted_at is null and order_id = any(v_ids);
  foreach v_tbl in array array['order_emails','deliveries','order_events','order_line_requirements','order_payments','sales_order_lines','sales_orders',
    'quote_lines','quotes','activities','leads','opportunities','account_contacts','addresses','bom_lines','contacts','accounts','products'] loop
    for v_id in execute format('select id from {schema}.%I where deleted_at is not null and (id = any($1) or %s)', v_tbl,
      ${DEMO_CHILD}) using v_ids loop
      v_used := false;
      if v_tbl in ('contacts', 'accounts', 'products', 'opportunities', 'quotes') then
        for v_fk in select c.conrelid::regclass as child, a.attname as col from pg_constraint c
          join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
          where c.contype = 'f' and c.confrelid = format('{schema}.%I', v_tbl)::regclass loop
          execute format('select exists (select 1 from %s where %I = $1)', v_fk.child, v_fk.col) into v_used using v_id;
          exit when v_used;
        end loop;
      end if;
      if v_used and v_tbl = 'quotes' then
        null; -- only its id is still needed
      elsif v_used then
        execute format('update {schema}.%I set deleted_at = null, deleted_by = null where id = $1', v_tbl) using v_id;
      else
        execute format('delete from {schema}.%I where id = $1', v_tbl) using v_id;
      end if;
    end loop;
  end loop;
  return true;
end; $purge$;`;
}

// ---------------- Inventory ----------------
const ALLOC = f.allocate();
function inventory() {
  const o: string[] = [];
  const itemSql = (sku: string) => `'${f.itemId(f.itemBySku(sku).n)}'`;
  o.push(`perform set_config('inventory.seeding', 'on', true);`);
  o.push(`if exists (select 1 from {schema}.items where id = '${f.itemId(1)}' and deleted_at is null) then return true; end if;`);
  o.push(`insert into {schema}.settings (singleton, currency, locale, timezone, alert_email_enabled, auto_draft_on_alert, draft_approval_required)
values ('main', 'BRL', 'pt-BR', 'America/Sao_Paulo', true, true, true)
on conflict (singleton) where deleted_at is null do update set currency = excluded.currency, locale = excluded.locale, timezone = excluded.timezone;
insert into {schema}.locations (code, name, kind, reservable, sort) values
  ('MATRIZ', 'Matriz — expedição', 'warehouse', true, 1), ('WIP-MNT', 'WIP montagem', 'wip', true, 2), ('QUAR-01', 'Quarentena entrada', 'quarantine', false, 3)
on conflict (code) where deleted_at is null do update set name = excluded.name;
select id into v_loc from {schema}.locations where code = 'MATRIZ' and deleted_at is null limit 1;
update {schema}.settings set default_location_id = v_loc where singleton = 'main' and deleted_at is null;`);
  o.push(`insert into {schema}.suppliers (id, name, trade_name, category, city, email, payment_terms, lead_time_days, min_order_minor, currency, rating, status) values
${f.suppliers.map((s) => `  ('${f.uid('5a01', s.n)}', ${q(s.name)}, ${q(s.trade)}, ${q(s.category)}, ${q(s.city)}, ${q(s.email)}, ${q(s.terms)}, ${s.lead}, ${s.min}, 'BRL', ${s.rating}, 'active')`).join(',\n')};
insert into {schema}.supplier_contacts (supplier_id, full_name, email, role, is_primary, receives_drafts) values
${f.suppliers.map((s) => `  ('${f.uid('5a01', s.n)}', ${q(s.contact[0])}, ${q(s.contact[1])}, '${s.contact[2]}', true, true)`).join(',\n')};`);
  o.push(`insert into {schema}.items (id, sku, name, kind, uom, category, min_qty, reorder_qty, preferred_supplier_id) values
${f.items.map((i) => `  ('${f.itemId(i.n)}', ${q(i.sku)}, ${q(i.name)}, '${i.kind}', '${i.uom}', ${q(i.category)}, ${i.min}, ${i.reorder}, ${i.supplier ? `'${f.uid('5a01', i.supplier)}'` : 'null'})`).join(',\n')};`);
  o.push(`insert into {schema}.supplier_items (supplier_id, item_id, supplier_sku, price_minor, moq, pack_qty, lead_time_days, preferred, active) values
${f.components.filter((c) => c.supplier).map((c) => `  ('${f.uid('5a01', c.supplier!)}', '${f.itemId(c.n)}', ${q(`${['', 'VH', 'FVB', 'ELS'][c.supplier!]}-${c.sku}`)}, ${c.cost}, ${c.uom === 'kg' ? 100 : 10}, ${c.uom === 'kg' ? 100 : 5}, ${f.suppliers[c.supplier! - 1].lead}, true, true)`).join(',\n')};`);
  o.push(seqTo('seq_mc', 31));
  const poMc = (mc: number) => `'MC-' || v_yy || '-${String(mc).padStart(4, '0')}'`;
  for (const po of f.demoPurchaseOrders) {
    const sup = f.uid('5a01', po.supplier);
    const id = f.purchaseDraftId(po.draft);
    const sent = po.receipt != null;
    const sentDay = sent ? po.receipt!.day - 2 : -3;
    const approvedDay = sent ? po.receipt!.day - 4 : null;
    if (po.mc === 31) {
      o.push(`insert into {schema}.purchase_drafts (id, number, supplier_id, status, origin, currency, total_minor, notes) values
  ('${id}', ${poMc(po.mc)}, '${sup}', 'draft', 'manual', 'BRL', 0, 'Minuta demo Lumina Bronze');`);
    } else {
      const email = q(f.suppliers[po.supplier - 1].contact[1]);
      o.push(`insert into {schema}.purchase_drafts (id, number, supplier_id, status, origin, currency, total_minor, approved_at, sent_at, sent_to, notes) values
  ('${id}', ${poMc(po.mc)}, '${sup}', 'sent', 'manual', 'BRL', 0, ${ts(approvedDay!)}, ${ts(sentDay)}, ${email}, 'Pedido demo');`);
    }
    o.push(`insert into {schema}.purchase_draft_lines (id, draft_id, item_id, reason, qty_suggested, qty, uom, unit_price_minor, line_total_minor) values
${po.lines.map((l) => {
    const it = f.itemBySku(l.sku);
    const total = l.qty * l.unitPrice;
    return `  ('${f.purchaseLineId(l.line)}', '${id}', '${f.itemId(it.n)}', '${l.reason}', ${l.qty}, ${l.qty}, '${it.uom}', ${l.unitPrice}, ${total})`;
  }).join(',\n')};`);
  }
  const poIds = f.demoPurchaseOrders.map((p) => `'${f.purchaseDraftId(p.draft)}'`).join(', ');
  o.push(`update {schema}.purchase_drafts d set total_minor = (select coalesce(sum(line_total_minor), 0) from {schema}.purchase_draft_lines where draft_id = d.id and deleted_at is null)
where d.id in (${poIds});`);
  // Opening balances (PO receipts are posted after; on-hand targets stay the fixture values).
  o.push(`insert into {schema}.stock_movements (number, kind, item_id, to_location_id, qty, reason) values
${f.items.filter((i) => f.openingBalanceQty(i) > 0).map((i, k) => `  ('MV-DEMO-${String(k + 1).padStart(3, '0')}', 'receipt', '${f.itemId(i.n)}', v_loc, ${f.openingBalanceQty(i)}, ${q(i.kind === 'finished_good' ? 'Produção concluída (demo)' : 'Saldo inicial demo')})`).join(',\n')};`);
  const receipts = f.demoPurchaseOrders.filter((p) => p.receipt).map((p) => {
    const ln = p.lines[0];
    const it = f.itemBySku(ln.sku);
    const r = p.receipt!;
    return `  ('${r.id}', '${r.mv}', 'receipt', '${f.itemId(it.n)}', v_loc, ${r.qty}, 'Recebimento de compra (demo)', '${f.purchaseLineId(ln.line)}')`;
  });
  o.push(`insert into {schema}.stock_movements (id, number, kind, item_id, to_location_id, qty, reason, purchase_draft_line_id) values
${receipts.join(',\n')};`);
  for (const p of f.demoPurchaseOrders) {
    if (!p.receipt) continue;
    o.push(`update {schema}.stock_movements set created_at = ${ts(p.receipt.day, 11)}, updated_at = ${ts(p.receipt.day, 11)} where number = '${p.receipt.mv}' and deleted_at is null;`);
  }
  o.push(`insert into {schema}.count_sessions (id, reference, location_id, category, status, client_ref) values
  ('${f.uid('5c02', 1)}', 'Inventário cíclico — Óptica', v_loc, 'Óptica', 'draft', '${f.demoCountSessionClientRef}');
-- Counted equal to expected: the demo items are fully reserved, so a shortfall could not be finalized.
update {schema}.count_session_lines csl set counted = csl.expected
from {schema}.items i where csl.session_id = '${f.uid('5c02', 1)}' and csl.item_id = i.id and i.sku in ('DV-LIS', 'DV-ANT') and csl.deleted_at is null;`);
  o.push(`insert into {schema}.reservations (id, sales_order_line_id, sales_order_id, order_number, item_id, location_id, qty, status, revision, source_key) values
${ALLOC.reservations.map((r, k) => `  ('${f.reservationId(k + 1)}', '${f.orderLineId(r.order, r.line)}', '${f.orderId(r.order)}', ${PV(r.order)}, ${itemSql(r.sku)}, v_loc, ${r.qty}, 'active', 1, 'demo:res:${k + 1}')`).join(',\n')};
insert into {schema}.shortages (id, sales_order_line_id, sales_order_id, order_number, item_id, qty_short, status) values
${ALLOC.shortages.map((s, k) => `  ('${f.shortageId(k + 1)}', '${f.orderLineId(s.order, s.line)}', '${f.orderId(s.order)}', ${PV(s.order)}, ${itemSql(s.sku)}, ${s.qty}, 'open')`).join(',\n')};
update {schema}.stock_balances b set reserved = coalesce((select sum(r.qty) from {schema}.reservations r where r.item_id = b.item_id and r.location_id = b.location_id and r.status = 'active' and r.deleted_at is null), 0)
where b.location_id = v_loc and b.lot_key = '';`);
  // Line progress mirrors Production and Shipping, so Sales sees the same stage per order line.
  const prog: string[] = [];
  for (const od of f.orders.filter(f.isConfirmed)) {
    od.lines.forEach((l, i) => {
      const ln = i + 1;
      const wo = f.workOrders.find((w) => w.order === od.n && w.line === ln);
      const shipped = f.shipments.filter((s) => s.stage !== 'coleta').flatMap((s) => s.lines.filter(([x]) => s.order === od.n && x === ln).map(([, qty]) => ({ qty, day: s.shippedDay })));
      const shippedQty = shipped.reduce((t, s) => t + s.qty, 0);
      const short = ALLOC.shortages.some((s) => s.order === od.n && s.line === ln);
      const finished = wo ? (wo.stage === 'concluida' ? l.qty : 0) : f.product(l.code).policy === 'resell' || od.status === 'shipped' || od.status === 'delivered' || od.status === 'closed' ? l.qty : 0;
      prog.push(`  ('${f.orderLineId(od.n, ln)}', ${short ? 50 : f.reservationState(od.n) === 'pending' ? 0 : 100}, ${short || f.reservationState(od.n) === 'pending' ? 'null' : ts(od.confirmed! + 1)}, ${wo?.startDay != null ? ts(wo.startDay) : 'null'}, ${finished}, ${wo?.endDay != null ? ts(wo.endDay) : finished ? ts(od.confirmed! + 3) : 'null'}, ${shippedQty}, ${shipped.length ? ts(Math.max(...shipped.map((s) => s.day!)), 14) : 'null'})`);
    });
  }
  o.push(`insert into {schema}.line_progress (sales_order_line_id, reserved_pct, reserved_complete_at, assembly_started_at, finished_qty, finished_at, shipped_qty, shipped_at) values
${prog.join(',\n')};`);
  o.push(`update {schema}.settings set seed_version = ${f.SEED_VERSION}, demo_mode = true where singleton = 'main' and deleted_at is null;`);
  o.push('return true;');
  return fn('lumina_seed_sample', o.join('\n'), ' v_loc uuid;');
}
function inventoryClear() {
  // The previous demo's three extra SKUs and its PV-24088 rows go too, so a legacy reseed leaves no orphan.
  const skus = [...f.items.map((i) => i.sku), 'SF-LUM80', 'PA-LUM80', 'PA-LUM40'].map(q).join(',');
  const orders = f.orders.map((x) => `'${f.orderId(x.n)}'`).join(',');
  const drafts = f.demoPurchaseOrders.map((p) => `'${f.purchaseDraftId(p.draft)}'`).join(',');
  const poLines = f.demoPurchaseOrders.flatMap((p) => p.lines.map((l) => `'${f.purchaseLineId(l.line)}'`)).join(',');
  return `create or replace function {schema}.lumina_clear_sample() returns boolean
language plpgsql security definer set search_path = {schema}, flutics_rt, public as $clear$
begin
  delete from {schema}.line_progress where sales_order_line_id in (${f.orders.flatMap((x) => x.lines.map((_, i) => `'${f.orderLineId(x.n, i + 1)}'`)).join(',')});
  delete from {schema}.purchase_draft_lines where deleted_at is null and (draft_id in (${drafts}) or item_id in (select id from {schema}.items where sku in (${skus}) and deleted_at is null));
  -- Fixture drafts by id; an alert draft only when every line it had was a fixture item (so a real alert draft stays).
  delete from {schema}.purchase_drafts d where d.deleted_at is null and (d.id in (${drafts})
    or (d.notes = 'Gerado por alerta' and not exists (select 1 from {schema}.purchase_draft_lines l where l.draft_id = d.id and l.deleted_at is null)));
  delete from {schema}.count_session_lines where deleted_at is null and session_id = '${f.uid('5c02', 1)}';
  delete from {schema}.count_sessions where deleted_at is null and client_ref = '${f.demoCountSessionClientRef}';
  delete from {schema}.stock_movements where deleted_at is null and (reason in ('Saldo inicial demo', 'Produção concluída (demo)', 'Recebimento de compra (demo)') or purchase_draft_line_id in (${poLines}) or item_id in (select id from {schema}.items where sku in (${skus}) and deleted_at is null));
  delete from {schema}.reservations where deleted_at is null and (sales_order_id in (${orders}) or order_number = 'PV-24088');
  delete from {schema}.shortages where deleted_at is null and (sales_order_id in (${orders}) or order_number = 'PV-24088');
  delete from {schema}.stock_alert_email_outbox where alert_id in (select id from {schema}.stock_alerts where item_id in (select id from {schema}.items where sku in (${skus}) and deleted_at is null));
  delete from {schema}.stock_alert_events where alert_id in (select id from {schema}.stock_alerts where item_id in (select id from {schema}.items where sku in (${skus}) and deleted_at is null));
  delete from {schema}.stock_alerts where item_id in (select id from {schema}.items where sku in (${skus}) and deleted_at is null);
  delete from {schema}.items where sku in (${skus}) and deleted_at is null;
  delete from {schema}.suppliers where name in (${f.suppliers.map((s) => q(s.name)).join(',')}) and deleted_at is null;
  -- Balances left behind by items that are gone or archived (old seed versions hard-deleted some items).
  delete from {schema}.stock_balances b where b.deleted_at is null
    and not exists (select 1 from {schema}.items i where i.id = b.item_id and i.deleted_at is null);
  insert into {schema}.settings (singleton, demo_mode) values ('main', false)
  on conflict (singleton) where deleted_at is null do update set demo_mode = false;
  return true;
end;
$clear$;`;
}

// ---------------- Billing ----------------
function billing() {
  const o: string[] = [];
  o.push(`if exists (select 1 from {schema}.clients where id = '${f.clientId(1)}' and deleted_at is null) then return true; end if;`);
  o.push(`insert into {schema}.settings (singleton, currency, locale, timezone, country, tax_id_label, legal_name, trade_name)
values ('main', 'BRL', 'pt-BR', 'America/Sao_Paulo', 'BR', 'CNPJ', 'Lumina Bronze Iluminação Ltda', 'Lumina Bronze')
on conflict (singleton) where deleted_at is null do update set legal_name = excluded.legal_name, trade_name = excluded.trade_name;
insert into {schema}.clients (id, legal_name, trade_name, tax_id, tax_id_type, country, currency, status, payment_terms, sales_account_id, email, phone) values
${f.accounts.map((a) => { const c = f.contacts.find((x) => x.links[0][0] === a.n && x.links[0][2])!; return `  ('${f.clientId(a.n)}', ${q(a.legal)}, ${q(a.trade)}, ${q(a.taxId)}, 'cnpj', 'BR', 'BRL', 'active', ${q(a.terms)}, '${f.accId(a.n)}', ${q(c.email)}, ${q(c.phone)})`; }).join(',\n')};`);
  o.push(seqTo('seq_nf', 10));
  // One receivable per confirmed order: it is released once the order is delivered.
  o.push(`insert into {schema}.receivables (id, sales_order_id, sales_order_number, account_id, total_minor, currency, status) values
${f.orders.filter(f.isConfirmed).map((od) => `  ('${f.receivableId(od.n)}', '${f.orderId(od.n)}', ${PV(od.n)}, '${f.accId(od.acc)}', ${f.orderTotal(od)}, 'BRL', '${f.receivableStatus(od)}')`).join(',\n')};`);
  for (const inv of f.invoices) {
    const od = orderOf(inv.order);
    const amounts = f.installmentAmounts(inv);
    const last = inv.installments[inv.installments.length - 1];
    o.push(`insert into {schema}.invoices (id, number, client_id, status, currency, sales_order_id, sales_order_number, subtotal_minor, total_minor, issued_at, due_at, pix_copy_paste, boleto_linha_digitavel, created_at, updated_at)
values ('${f.invoiceId(inv.n)}', ${NF(inv.n)}, '${f.clientId(od.acc)}', 'issued', 'BRL', '${f.orderId(od.n)}', ${PV(od.n)}, ${f.invoiceTotal(inv)}, ${f.invoiceTotal(inv)}, ${ts(inv.issued)}, ${dt(last.due)},
  '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865405289.005802BR5925Lumina Bronze Iluminação6009Sao Paulo62070503***6304ABC${inv.n}',
  '34191.79001 01043.510047 91020.150008 8 84400000028900', ${ts(inv.issued)}, ${ts(inv.issued)});
insert into {schema}.invoice_lines (id, invoice_id, line_no, sales_order_line_id, product_code, description, qty, uom, unit_price_minor, line_total_minor) values
${od.lines.map((l, i) => `  ('${f.invoiceLineId(inv.n, i + 1)}', '${f.invoiceId(inv.n)}', ${i + 1}, '${f.orderLineId(od.n, i + 1)}', ${q(l.code)}, ${q(f.product(l.code).name)}, ${l.qty}, 'un', ${Math.round(f.lineTotal(l) / l.qty)}, ${f.lineTotal(l)})`).join(',\n')};
insert into {schema}.installments (id, invoice_id, seq, due_date, amount_minor, status) values
${inv.installments.map((x, i) => `  ('${f.installmentId(inv.n, i + 1)}', '${f.invoiceId(inv.n)}', ${i + 1}, ${dt(x.due)}, ${amounts[i]}, 'open')`).join(',\n')};`);
    const pays = inv.installments.map((x, i) => ({ x, i })).filter(({ x }) => x.paidDay !== null);
    if (pays.length) {
      o.push(`insert into {schema}.payments (id, invoice_id, installment_id, amount_minor, method, paid_at, status) values
${pays.map(({ x, i }) => `  ('${f.paymentId(inv.n, i + 1)}', '${f.invoiceId(inv.n)}', '${f.installmentId(inv.n, i + 1)}', ${amounts[i]}, '${f.payMethods[(inv.n + i) % 3]}', ${ts(x.paidDay!, 11)}, 'posted')`).join(',\n')};`);
    }
    o.push(`perform {schema}.billing_apply_payments('${f.invoiceId(inv.n)}');`);
  }
  for (const inv of f.legacyInvoices) {
    const amounts = f.legacyInstallmentAmounts(inv);
    const last = inv.installments[inv.installments.length - 1];
    const prod = f.product(inv.code);
    const total = f.legacyInvoiceTotal(inv);
    o.push(`insert into {schema}.invoices (id, number, client_id, status, currency, subtotal_minor, total_minor, issued_at, due_at, created_at, updated_at)
values ('${f.invoiceId(inv.n)}', ${NF(inv.n)}, '${f.clientId(inv.client)}', 'issued', 'BRL', ${total}, ${total}, ${ts(inv.issued)}, ${dt(last.due)}, ${ts(inv.issued)}, ${ts(inv.issued)});
insert into {schema}.invoice_lines (id, invoice_id, line_no, product_code, description, qty, uom, unit_price_minor, line_total_minor) values
  ('${f.invoiceLineId(inv.n, 1)}', '${f.invoiceId(inv.n)}', 1, ${q(prod.code)}, ${q(prod.name)}, ${inv.qty}, 'un', ${prod.price}, ${total});
insert into {schema}.installments (id, invoice_id, seq, due_date, amount_minor, status) values
${inv.installments.map((x, i) => `  ('${f.installmentId(inv.n, i + 1)}', '${f.invoiceId(inv.n)}', ${i + 1}, ${dt(x.due)}, ${amounts[i]}, 'open')`).join(',\n')};
perform {schema}.billing_apply_payments('${f.invoiceId(inv.n)}');`);
  }
  const seededInvoiceIds = [...f.invoices, ...f.legacyInvoices].map((i) => `'${f.invoiceId(i.n)}'`).join(',');
  o.push(`update {schema}.installments set status = 'overdue' where status = 'open' and due_date < current_date and invoice_id in (${seededInvoiceIds});`);
  const poMcSql = (mc: number) => `'MC-' || v_yy || '-${String(mc).padStart(4, '0')}'`;
  o.push(`insert into {schema}.bills (supplier, document, category, due_date, issued_on, amount_minor, currency, status, paid_on, source_key, po_id, po_number) values
${f.demoBills.map((b) => {
    const po = b.poDraft ? f.demoPurchaseOrders.find((p) => p.draft === b.poDraft)! : null;
    const poId = po ? `'${f.purchaseDraftId(po.draft)}'` : 'null';
    const poNum = po ? poMcSql(po.mc) : 'null';
    return `  (${q(b.supplier)}, ${b.poDraft ? q(`NF demo MC-${String(po!.mc).padStart(4, '0')}`) : 'null'}, 'Compras', ${dt(b.dueDay)}, ${dt(b.issuedDay)}, ${b.amount}, 'BRL', '${b.status}', ${b.status === 'paid' ? dt(b.issuedDay + 1) : 'null'}, '${f.demoBillKey(b)}', ${poId}, ${poNum})`;
  }).join(',\n')};`);
  // The insert trigger forces approval to pending; approve the demo bills the way billing_decide_bill does.
  o.push(`perform set_config('billing.decision', 'on', true);
update {schema}.bills set approval = 'approved', decided_at = now() where deleted_at is null and source_key in (${f.demoBills.filter((b) => b.approval === 'approved').map((b) => `'${f.demoBillKey(b)}'`).join(', ')});
perform set_config('billing.decision', 'off', true);`);
  const inv3 = f.invoices[2];
  o.push(`perform {schema}.billing_issue_credit_note('${f.invoiceId(inv3.n)}', ${f.invoice3CreditNoteMinor()}, ${q('Desconto por avaria na embalagem')}, '${f.demoCreditNoteClientRef}'::uuid, ${dt(inv3.issued + 1)});`);
  o.push(`insert into {schema}.bank_transactions (dedupe_key, transaction_date, description, amount_minor, currency) values
${f.demoBankTransactions().map((t) => `  ('demo:bt:${t.n}', ${dt(t.day)}, ${q(t.description)}, ${t.amount}, 'BRL')`).join(',\n')}
on conflict (dedupe_key) where deleted_at is null do nothing;`);
  o.push(done(f.BILLING_SEED_VERSION));
  o.push('return true;');
  return fn('billing_seed_sample', o.join('\n'));
}

// ---------------- Shipping ----------------
function shipping() {
  const o: string[] = [];
  o.push(`if exists (select 1 from {schema}.shipments where client_ref = '${f.shipmentId(1)}' and deleted_at is null) then return true; end if;`);
  o.push(`insert into {schema}.stages (entity, key, label, color, wip_limit, position, is_done) values
  ('shipments', 'separar', 'A separar', '#8B95A5', null, 0, false), ('shipments', 'embalar', 'Embalando', '#4C8DF6', 6, 1, false),
  ('shipments', 'coleta', 'Aguardando coleta', '#F4B740', null, 2, false), ('shipments', 'transito', 'Em trânsito', '#22A6C9', null, 3, false),
  ('shipments', 'ocorrencia', 'Com ocorrência', '#E5484D', null, 4, false), ('shipments', 'entregue', 'Entregue', '#2FBF71', null, 5, true)
on conflict (entity, key) where deleted_at is null do nothing;
insert into {schema}.custom_fields (entity, key, label, field_type, position) values ('shipments', 'f_nf', 'Nota fiscal', 'text', 0)
on conflict (entity, key) where deleted_at is null do nothing;
insert into {schema}.carriers (name, mode, sla_days) values
${f.carriers.map(([n, m, d]) => `  (${q(n)}, '${m}', ${d})`).join(',\n')}
on conflict (name) where deleted_at is null do nothing;`);
  const amountOf = (s: f.Shipment) => s.lines.reduce((t, [ln, qty]) => t + Math.round((f.lineTotal(orderOf(s.order).lines[ln - 1]) * qty) / orderOf(s.order).lines[ln - 1].qty), 0);
  o.push(`insert into {schema}.shipments (id, client_ref, title, sales_order_ref, customer, stage, due_date, amount_minor, flag, carrier_id, tracking_code, dock, weight_g, volumes, freight_minor, destination_city, destination_uf, shipped_at, delivered_at, progress, tags, created_at, updated_at) values
${f.shipments.map((s) => {
    const od = orderOf(s.order), a = acc(od.acc), amt = amountOf(s);
    const qty = s.lines.reduce((t, [, x]) => t + x, 0);
    return `  ('${f.shipmentId(s.n)}', '${f.shipmentId(s.n)}', ${q(`${f.shipmentNumber(s.n)} · ${a.trade}`)}, ${PV(od.n)}, ${q(a.trade)}, '${s.stage}', ${dt(s.deliveredDay ?? (s.shippedDay != null ? s.shippedDay + 3 : od.promised - 3))}, ${amt}, 'normal', (select id from {schema}.carriers c where c.name = ${q(s.carrier)} and c.deleted_at is null), ${q(s.code)}, ${q(s.dock ?? null)}, ${f.shipmentWeightG(s)}, ${Math.max(1, Math.ceil(qty / 10))}, ${Math.round(amt * 0.035)}, ${q(a.city)}, '${a.uf}', ${s.shippedDay != null ? ts(s.shippedDay, 14) : 'null'}, ${s.deliveredDay != null ? ts(s.deliveredDay, 15) : 'null'}, ${s.stage === 'entregue' ? 100 : s.stage === 'transito' ? 60 : 0}, '[]'::jsonb, ${ts(s.createdDay)}, ${ts(s.createdDay)})`;
  }).join(',\n')};`);
  o.push(`insert into {schema}.shipment_lines (shipment_id, sales_order_line_id, qty, weight_g, amount_minor) values
${f.shipments.flatMap((s) => s.lines.map(([ln, qty]) => { const l = orderOf(s.order).lines[ln - 1]; return `  ('${f.shipmentId(s.n)}', '${f.orderLineId(s.order, ln)}', ${qty}, ${qty * 1500}, ${Math.round((f.lineTotal(l) * qty) / l.qty)})`; })).join(',\n')};`);
  o.push(`insert into {schema}.shipments_events (shipment_id, kind, text) select id, 'created', 'Criada' from {schema}.shipments where client_ref in (${f.shipments.map((s) => `'${f.shipmentId(s.n)}'`).join(',')});`);
  const ev: string[] = [];
  for (const s of f.shipments) {
    if (s.shippedDay != null) ev.push(`  ('${f.shipmentId(s.n)}', 'posted', 'demo-s${s.n}-1', ${ts(s.shippedDay, 14)}, 'Expedição', 'Carga conferida e embarcada')`);
    if (s.shippedDay != null) ev.push(`  ('${f.shipmentId(s.n)}', 'in_transit', 'demo-s${s.n}-2', ${ts(s.shippedDay + 1, 8)}, ${q(acc(orderOf(s.order).acc).city)}, 'Em rota de entrega')`);
    if (s.deliveredDay != null) ev.push(`  ('${f.shipmentId(s.n)}', 'delivered', 'demo-s${s.n}-3', ${ts(s.deliveredDay, 15)}, ${q(acc(orderOf(s.order).acc).city)}, 'Entregue ao destinatário')`);
  }
  o.push(`insert into {schema}.tracking_events (shipment_id, source, status, external_id, occurred_at, location, description)
select s.id, 'own_fleet', v.status, v.ext, v.at, v.loc, v.descr from (values
${ev.map((e) => e.replace(/^  \('([^']+)', /, "  ('$1'::uuid, ")).join(',\n')}
) as v(ref, status, ext, at, loc, descr) join {schema}.shipments s on s.client_ref = v.ref and s.deleted_at is null;`);
  o.push(done());
  o.push('return true;');
  return fn('shipping_seed_demo', o.join('\n'));
}

// ---------------- Production ----------------
function production() {
  const o: string[] = [];
  o.push(`if exists (select 1 from {schema}.work_orders where client_ref = '${f.workOrderId(1)}' and deleted_at is null) then return true; end if;`);
  o.push(`insert into {schema}.stages (entity, key, label, color, wip_limit, position, is_done) values
  ('work_orders', 'planejada', 'Planejada', '#8B95A5', null, 0, false), ('work_orders', 'separacao', 'Separação de material', '#4C8DF6', null, 1, false),
  ('work_orders', 'producao', 'Em produção', '#F2A33A', 5, 2, false), ('work_orders', 'inspecao', 'Inspeção', '#A78BFA', 3, 3, false),
  ('work_orders', 'concluida', 'Concluída', '#2FBF71', null, 4, true), ('work_orders', 'cancelada', 'Cancelada', '#98A2B3', null, 5, true)
on conflict (entity, key) where deleted_at is null do nothing;
insert into {schema}.custom_fields (entity, key, label, field_type, position) values ('work_orders', 'f_lote', 'Lote da matéria-prima', 'text', 0)
on conflict (entity, key) where deleted_at is null do nothing;`);
  o.push(seqTo('seq_op', 450));
  o.push(`insert into {schema}.work_orders (id, client_ref, number, title, subtitle, stage, due_date, amount_minor, progress, flag, tags, product, station, qty, produced_qty, scrap_qty,
  sales_order_ref, sales_order_id, sales_order_line_id, customer, planned_start, planned_end, actual_start, actual_end, released_at, created_at, updated_at) values
${f.workOrders.map((w) => {
    const od = orderOf(w.order), l = od.lines[w.line - 1], p = f.product(l.code);
    const created = (od.confirmed ?? 0);
    return `  ('${f.workOrderId(w.n)}', '${f.workOrderId(w.n)}', 'OP-' || v_yy || '-${String(400 + w.n).padStart(4, '0')}', ${q(`OP-${l.code} · ${p.name}`)}, ${q(`${l.qty} un · ${acc(od.acc).trade}`)}, '${w.stage}', ${dt(f.woDue(w))}, ${f.lineTotal(l)}, ${w.progress}, '${w.flag ?? 'normal'}', to_jsonb(array[${q(w.station)}]), ${q(p.name)}, ${q(w.station)}, ${l.qty}, ${w.produced}, ${w.scrap},
    ${PV(od.n)}, '${f.orderId(od.n)}', '${f.orderLineId(od.n, w.line)}', ${q(acc(od.acc).trade)}, ${dt(w.releaseDay ?? created + 7)}, ${dt(f.woDue(w) - 2)}, ${w.startDay != null ? dt(w.startDay) : 'null'}, ${w.endDay != null ? dt(w.endDay) : 'null'}, ${w.releaseDay != null ? ts(w.releaseDay) : 'null'}, ${ts(created + 1)}, ${ts(created + 1)})`;
  }).join(',\n')};`);
  o.push(`insert into {schema}.work_orders_events (work_order_id, kind, text) select id, 'created', 'Criada' from {schema}.work_orders where client_ref in (${f.workOrders.map((w) => `'${f.workOrderId(w.n)}'`).join(',')});`);
  o.push(`insert into {schema}.stations (name, kind, status, capacity_per_hour, current_order_id, status_note, position) values
  ('Corte a laser', 'corte', 'idle', 80, null, null, 0),
  ('Dobra', 'conformação', 'running', 60, (select id from {schema}.work_orders where client_ref = '${f.workOrderId(8)}'), null, 1),
  ('Solda', 'solda', 'down', 20, null, 'Parada: troca de eletrodo', 2),
  ('Banho e pintura', 'acabamento', 'idle', 120, null, null, 3),
  ('Montagem', 'montagem', 'setup', 40, null, 'Setup de gabarito', 4),
  ('Embalagem', 'expedição', 'idle', 90, null, 'Aguardando peças da montagem', 5)
on conflict (name) where deleted_at is null do nothing;
insert into {schema}.downtime_events (client_ref, station_id, cause, started_at, ended_at, note)
select v.client_ref, s.id, v.cause, now() - make_interval(hours => v.h), case when v.mins is null then null else now() - make_interval(hours => v.h) + make_interval(mins => v.mins) end, v.note
from (values
  ('seed:downtime-1', 'Solda', 'tool_change', 1, null, 'Troca de eletrodo'), ('seed:downtime-2', 'Corte a laser', 'tool_change', 20, 60, 'Troca de bico de corte'), ('seed:downtime-3', 'Dobra', 'tool_change', 44, 90, 'Troca de matriz'),
  ('seed:downtime-4', 'Montagem', 'material_shortage', 30, 120, 'Falta de parafusos'), ('seed:downtime-5', 'Embalagem', 'material_shortage', 52, 48, 'Aguardando peças da montagem'),
  ('seed:downtime-6', 'Solda', 'corrective_maintenance', 72, 131, 'Reparo da tocha'), ('seed:downtime-7', 'Banho e pintura', 'setup', 96, 96, 'Troca de cor'), ('seed:downtime-8', 'Corte a laser', 'quality_adjustment', 120, 54, 'Ajuste de foco')
) as v(client_ref, station, cause, h, mins, note)
join {schema}.stations s on s.name = v.station and s.deleted_at is null
where not exists (select 1 from {schema}.downtime_events d where d.client_ref = v.client_ref and d.deleted_at is null);`);
  o.push(done());
  o.push('return true;');
  return fn('production_seed_demo', o.join('\n'));
}

// ---------------- Marketing ----------------
function marketing() {
  const campaignIds = `array[${f.campaigns.map((c) => `'${f.campaignId(c.n)}'`).join(',')}]::uuid[]`;
  const o: string[] = [];
  o.push(`if exists (select 1 from {schema}.campaigns where client_ref = '${f.campaignId(1)}' and deleted_at is null) then return true; end if;`);
  o.push(`if exists (select 1 from {schema}.campaigns where client_ref = '${f.campaignId(1)}') then
  perform {schema}.marketing_clear_sample(); -- archives what is still live
  delete from {schema}.channel_metrics where campaign_id = any(${campaignIds});
  delete from {schema}.campaigns_events where campaign_id = any(${campaignIds});
  delete from {schema}.campaigns where id = any(${campaignIds});
end if;`);
  o.push(`insert into {schema}.stages (entity, key, label, color, wip_limit, position, is_done) values
  ('campaigns', 'ideia', 'Ideia', '#8B95A5', null, 0, false), ('campaigns', 'briefing', 'Briefing', '#4C8DF6', null, 1, false),
  ('campaigns', 'producao', 'Produção', '#F4B740', 4, 2, false), ('campaigns', 'aprovacao', 'Aprovação', '#A78BFA', 3, 3, false), ('campaigns', 'no_ar', 'No ar', '#2FBF71', null, 4, true)
on conflict (entity, key) where deleted_at is null do nothing;
insert into {schema}.custom_fields (entity, key, label, field_type, position) values ('campaigns', 'f_publico', 'Público-alvo', 'text', 0)
on conflict (entity, key) where deleted_at is null do nothing;`);
  // leads = leads Sales holds for the campaign; spent = the sum of its daily spend below.
  o.push(`insert into {schema}.campaigns (id, client_ref, title, stage, due_date, amount_minor, flag, channel, start_date, end_date, spent_minor, leads, progress) values
${f.campaigns.map((c) => `  ('${f.campaignId(c.n)}', '${f.campaignId(c.n)}', ${q(c.title)}, '${c.stage}', ${dt(c.stage === 'no_ar' ? c.end : c.start)}, ${c.budget}, '${c.flag}', '${c.channel}', ${dt(c.start)}, ${dt(c.end)}, ${c.spent}, ${f.campaignLeads(c.n)}, ${Math.round((c.spent * 100) / c.budget)})`).join(',\n')};
insert into {schema}.campaigns_events (campaign_id, kind, text) select id, 'created', 'Criado' from {schema}.campaigns where client_ref in (${f.campaigns.map((c) => `'${f.campaignId(c.n)}'`).join(',')});`);
  const rows = f.metrics();
  o.push(`insert into {schema}.channel_metrics (day, channel, campaign_id, spend_minor, impressions, clicks, leads, orders) values
${rows.map((r) => `  (${dt(r.day)}, '${r.channel}', '${f.campaignId(r.campaign)}', ${r.spend}, ${r.impressions}, ${r.clicks}, ${r.leads}, ${r.orders})`).join(',\n')};`);
  o.push(done());
  o.push('return true;');
  return fn('marketing_seed_demo', o.join('\n'));
}

// ---------------- Inbox ----------------
function inbox() {
  const o: string[] = [];
  o.push(`if exists (select 1 from {schema}.participants where source_key = 'demo:p1' and deleted_at is null) then return true; end if;`);
  o.push(`insert into {schema}.channels (kind, name, external_account_id, secret_name, status)
values ('instagram', 'Instagram (demonstração)', 'demo-instagram', 'demo-sem-credencial', 'paused') on conflict do nothing;
select id into v_ch from {schema}.channels where kind = 'instagram' and external_account_id = 'demo-instagram' and deleted_at is null;
if v_ch is null then return false; end if;`);
  o.push(`insert into {schema}.participants (channel_id, external_id, handle, display_name, source_key, sales_contact_id, sales_account_id) values
${f.conversations.map((c) => `  (v_ch, 'demo-${c.n}', ${q(c.handle)}, ${q(c.name)}, 'demo:p${c.n}', '${f.contactId(c.contact)}', '${f.accId(c.acc)}')`).join(',\n')}
on conflict do nothing;
insert into {schema}.conversations (channel_id, participant_id, kind, status, priority, last_inbound_at, last_outbound_at, first_unanswered_at, preview, source_key, sales_contact_id, sales_account_id, sales_opportunity_id)
select v_ch, p.id, 'dm', v.status, v.priority, now() - make_interval(hours => v.inb), case when v.outb is null then null else now() - make_interval(hours => v.outb) end,
       case when v.outb is null then now() - make_interval(hours => v.inb) else null end, v.preview, v.sk, v.contact::uuid, v.acc::uuid, v.opp::uuid
from (values
${f.conversations.map((c) => `  ('demo:p${c.n}', 'demo:c${c.n}', '${c.status}', '${c.priority}', ${c.inboundH}, ${c.outboundH ?? 'null::int'}, ${txt(c.messages[c.messages.length - 1][2]).replace(/^'/, "'")}, '${f.contactId(c.contact)}', '${f.accId(c.acc)}', '${f.oppId(c.opp)}')`).join(',\n')}
) as v(psk, sk, status, priority, inb, outb, preview, contact, acc, opp)
join {schema}.participants p on p.source_key = v.psk and p.deleted_at is null
on conflict do nothing;`);
  const msgs = f.conversations.flatMap((c) => c.messages.map(([dir, h, body], i) => `  ('demo:c${c.n}', '${dir}', 'demo:m${c.n}-${i + 1}', ${txt(body)}, now() - make_interval(hours => ${h}), '${dir === 'inbound' ? 'received' : 'sent'}')`));
  o.push(`insert into {schema}.messages (conversation_id, direction, source_key, body, sent_at, delivery_status)
select c.id, v.dir, v.sk, v.body, v.at, v.st from (values
${msgs.join(',\n')}
) as v(csk, dir, sk, body, at, st) join {schema}.conversations c on c.source_key = v.csk and c.deleted_at is null
on conflict do nothing;`);
  o.push(`-- created_by stays null even when an admin loads the demo, so clear can tell these from user-written replies.
insert into {schema}.canned_replies (title, body, channel_kinds, created_by)
select v.title, v.body, '["instagram","facebook","whatsapp"]'::jsonb, null
from (values
  ('Boas-vindas', 'Olá! Obrigado pelo contato. Já vamos ajudar você.'),
  ('Prazo de entrega', 'O prazo depende do produto; confirmamos a data ao fechar o pedido.'),
  ('Orçamento enviado', 'Enviamos o orçamento. Qualquer dúvida, é só responder aqui.')
) as v(title, body)
where not exists (select 1 from {schema}.canned_replies c where c.title = v.title and c.deleted_at is null);`);
  o.push(done());
  o.push('return true;');
  return fn('inbox_seed_demo', o.join('\n'), ' v_ch uuid;');
}

// ---------------- People ----------------
function people() {
  const o: string[] = [];
  o.push(`if exists (select 1 from {schema}.candidates where client_ref = '${f.uid('4b2d', 1)}' and deleted_at is null) then return true; end if;`);
  o.push(`insert into {schema}.stages (entity, key, label, color, wip_limit, position, is_done) values
  ('candidates', 'triagem', 'Triagem', '#8B95A5', null, 0, false), ('candidates', 'entrevista', 'Entrevista', '#6C5CE7', 6, 1, false), ('candidates', 'teste', 'Teste prático', '#F4B740', 4, 2, false),
  ('candidates', 'proposta', 'Proposta', '#E5879E', null, 3, false), ('candidates', 'contratado', 'Contratado', '#2FBF71', null, 4, true)
on conflict (entity, key) where deleted_at is null do nothing;
insert into {schema}.custom_fields (entity, key, label, field_type, position) values ('candidates', 'f_indicacao', 'Indicado por', 'text', 0)
on conflict (entity, key) where deleted_at is null do nothing;`);
  o.push(`insert into {schema}.candidates (id, client_ref, title, subtitle, stage, due_date, amount_minor, flag, tags, job_title, source) values
${f.candidates.map(([name, job, stage, due, salary, flag, src, srcl], i) => `  ('${f.uid('4b2d', i + 1)}', '${f.uid('4b2d', i + 1)}', ${q(`${name} · ${job}`)}, ${q(`Fonte: ${srcl}`)}, '${stage}', ${dt(due)}, ${salary * 100}, '${flag}', to_jsonb(array[${q(srcl)}]), ${q(job)}, '${src}')`).join(',\n')};
insert into {schema}.candidates_events (candidate_id, kind, text) select id, 'created', 'Currículo recebido' from {schema}.candidates where client_ref in (${f.candidates.map((_, i) => `'${f.uid('4b2d', i + 1)}'`).join(',')});`);
  o.push(`insert into {schema}.people (id, client_ref, full_name, role, department, status, hired_on) values
${f.people.map(([name, role, dept, status, months], i) => `  ('${f.uid('5c3e', i + 1)}', '${f.uid('5c3e', i + 1)}', ${q(name)}, ${q(role)}, ${q(dept)}, '${status}', current_date - ${months * 30})`).join(',\n')};
insert into {schema}.time_off (person_id, kind, start_date, end_date, status)
select p.id, v.kind, current_date + v.s, current_date + v.e, v.status from (values
  (1, 'vacation', 14, 28, 'approved'), (2, 'vacation', 21, 28, 'approved'), (3, 'vacation', -5, 9, 'approved'), (4, 'vacation', 28, 49, 'approved'),
  (12, 'vacation', 28, 42, 'approved'), (5, 'vacation', 21, 35, 'approved'), (7, 'vacation', 28, 42, 'approved'), (8, 'sick', -20, 40, 'approved'),
  (9, 'vacation', 0, 7, 'approved'), (11, 'vacation', 35, 49, 'approved'), (4, 'vacation', 84, 98, 'requested'), (7, 'vacation', 112, 126, 'requested')
) as v(n, kind, s, e, status) join {schema}.people p on p.client_ref = ('5c3e0000-0000-4000-8000-' || lpad(v.n::text, 12, '0'))::uuid;`);
  o.push(done());
  o.push('return true;');
  return fn('people_seed_demo', o.join('\n'));
}

// ---------------- Reseed of unmodified legacy demo data ----------------
// A workspace seeded by the previous demo is replaced only if every row of the app still looks untouched: one seed
// transaction (single created_at) and never updated (updated_at = created_at). Anything else, and any error, leaves it alone.
// `derived` tables are kept in step by triggers (so their updated_at moves): wiped with the rest, not part of the untouched check.
function reseed(app: string, seedFn: string, tables: string[], clearFn?: string, derived: string[] = [], version = f.SEED_VERSION) {
  const checks = tables.map((t) => `select created_at, updated_at from {schema}.${t}`).join('\n      union all ');
  const wipe = clearFn ? `perform {schema}.${clearFn}();` : [...tables, ...derived].reverse().map((t) => `delete from {schema}.${t};`).join('\n    ');
  return `create or replace function {schema}.${app}_reseed_legacy() returns boolean
language plpgsql security definer set search_path = {schema}, flutics_rt, public as $re$
declare v_stamps bigint; v_edited bigint;
begin
  if exists (select 1 from {schema}.settings where (demo_mode is false or seed_version >= ${version}) and deleted_at is null) then return false; end if;
  select count(distinct created_at), count(*) filter (where updated_at <> created_at) into v_stamps, v_edited from (
      ${checks}
  ) x;
  if v_stamps > 1 or v_edited > 0 then return false; end if;
  begin
    ${wipe}
    return {schema}.${seedFn}();
  exception when others then
    raise warning '${app}: demo reseed skipped (%)', sqlerrm;
    return false;
  end;
end; $re$;`;
}

export type Spec = { file: string; start: string; end: string; blocks: () => string[] };
const apps = path.resolve(import.meta.dirname, '../apps');
const SALES_TABLES = ['deliveries', 'order_events', 'order_line_requirements', 'order_payments', 'sales_order_lines', 'sales_orders', 'quote_lines', 'quotes', 'activities', 'leads', 'opportunities', 'account_contacts', 'addresses', 'bom_lines', 'contacts', 'accounts', 'products'];
export const specs: Spec[] = [
  { file: 'sales', start: 'create or replace function {schema}.vendas_seed_sample()', end: "      - |\n        create or replace function {schema}.sales_seed_if_empty()",
    blocks: () => [sales(), salesClear(), salesPurge(), reseed('sales', 'vendas_seed_sample', SALES_TABLES)] },
  { file: 'inventory', start: 'create or replace function {schema}.lumina_seed_sample()', end: "      - |\n        create or replace function {schema}.inventory_seed_if_empty()",
    blocks: () => [inventory(), inventoryClear(), reseed('inventory', 'lumina_seed_sample', ['line_progress', 'purchase_draft_lines', 'purchase_drafts', 'stock_movements', 'reservations', 'shortages', 'supplier_items', 'supplier_contacts', 'items', 'suppliers'], 'lumina_clear_sample', ['count_session_lines', 'count_sessions'])] },
  { file: 'billing', start: 'create or replace function {schema}.billing_seed_sample()', end: '        -- p_aliases: ids of companies merged',
    blocks: () => [billing(), reseed('billing', 'billing_seed_sample', ['bank_transactions', 'bills', 'credit_notes', 'payments', 'installments', 'invoice_lines', 'invoices', 'receivables', 'clients'], 'billing_clear_sample', [], f.BILLING_SEED_VERSION)] },
  { file: 'shipping', start: 'create or replace function {schema}.shipping_seed_demo()', end: "      - |\n        create or replace function {schema}.shipping_seed_if_empty()", blocks: () => [shipping(), reseed('shipping', 'shipping_seed_demo', ['shipments', 'shipments_events', 'shipment_lines', 'tracking_events'])] },
  { file: 'production', start: 'create or replace function {schema}.production_seed_demo()', end: "      - |\n        create or replace function {schema}.production_seed_if_empty()", blocks: () => [production(), reseed('production', 'production_seed_demo', ['work_orders', 'work_orders_events', 'work_order_time', 'stations', 'downtime_events'], undefined, ['work_order_status'])] },
  { file: 'marketing', start: 'create or replace function {schema}.marketing_seed_demo()', end: "      - |\n        create or replace function {schema}.marketing_seed_if_empty()", blocks: () => [marketing(), reseed('marketing', 'marketing_seed_demo', ['campaigns', 'campaigns_events', 'channel_metrics'])] },
  { file: 'inbox', start: 'create or replace function {schema}.inbox_seed_demo()', end: '        create or replace function {schema}.inbox_clear_demo()', blocks: () => [inbox(), reseed('inbox', 'inbox_seed_demo', ['channels', 'participants', 'conversations', 'messages'], 'inbox_clear_demo')] },
  { file: 'people', start: 'create or replace function {schema}.people_seed_demo()', end: "      - |\n        create or replace function {schema}.people_seed_if_empty()", blocks: () => [people(), reseed('people', 'people_seed_demo', ['candidates', 'candidates_events', 'people', 'time_off'])] },
];

const BEGIN = '        -- seed:begin (generated by scripts/gen-seeds.ts from apps/seed-fixture.ts; edit those, not this block)';
const END = '        -- seed:end';
const indent = (s: string) => s.split('\n').map((l) => (l ? `        ${l}` : l)).join('\n');

export function render(spec: Spec, src: string) {
  const body = `${BEGIN}\n${spec.blocks().map(indent).join('\n')}\n${END}\n`;
  const b = src.indexOf(BEGIN);
  if (b >= 0) {
    const e = src.indexOf(END, b);
    return src.slice(0, b) + body + src.slice(e + END.length + 1);
  }
  const s = src.indexOf(`        ${spec.start}`);
  const e = src.indexOf(spec.end, s);
  if (s < 0 || e < 0) throw new Error(`${spec.file}: anchors not found`);
  return src.slice(0, s) + body + src.slice(e);
}

if (process.argv[1] === import.meta.filename) {
  const check = process.argv.includes('--check');
  let stale = false;
  for (const spec of specs) {
    const p = path.join(apps, spec.file, 'flutics.yaml');
    const src = fs.readFileSync(p, 'utf8');
    const out = render(spec, src);
    if (out !== src) {
      if (check) { console.error(`${spec.file}/flutics.yaml is out of date: run node scripts/gen-seeds.ts`); stale = true; } else fs.writeFileSync(p, out);
    }
  }
  if (stale) process.exit(1);
}
