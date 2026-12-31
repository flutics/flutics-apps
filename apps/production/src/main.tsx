import './i18n';
import { t } from './i18n';
import { useCallback, useMemo } from 'react';
import { App, Button, ConfigProvider, Modal, theme } from 'antd';
import {
  BarChartOutlined,
  ContainerOutlined,
  DashboardOutlined,
  DownloadOutlined,
  PrinterOutlined,
  ProfileOutlined,
  SlidersOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { AutomationsPanel } from './flutics-ui';
import dayjs from 'dayjs';
import { navigateApp, query, useAppRoute, useLocale, useQuery } from '@flutics/sdk';
import { HBars, Metric, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, day, fmtDate, usePhone, type Item, type Noun } from './kit/workspace';
import { exportCsv } from './exportCsv';
import { PrintSheet, PRINT_CSS } from './PrintSheet';
import { run, useBoard, useConfig } from './kit/backend';
import { downtimeRows, lateOrders, orderApi, scrapByOrder, scrapPct, toStation, type DowntimeRow, type OrderRow, type StationRow } from './model';
import { Floor } from './Hero';
import { StationEditor } from './Stations';
import { BomsPanel, OrdersBomToolbar, WorkOrderBomSelect } from './Boms';
import { completeWorkOrderWithStock, WorkOrderFlow, WorkOrderStockPanel, WorkOrderStockSync } from './StockSync';
import { formatQty, materialAvailability, requiredMaterials, type BomRow, type BomSnapshot, type StockAvailRow } from './bom';
import { antdLocale, validateMessages } from './flutics-ui';

const LOOK = { accent: '#C46A0E', accentDark: '#F2A33A', ink: '#10181E', ink2: '#1F2F3A' };
const WIDGET_DEFS = [
  { key: 'floor', label: 'Shop floor', hint: 'Stations and orders in progress' },
  { key: 'kpis', label: 'KPIs', hint: 'In production, scrap, delays, and stopped stations' },
  { key: 'output', label: 'Order progress', hint: 'Orders in production and inspection' },
  { key: 'downtime', label: 'Downtime by cause', hint: 'Minutes this week' },
  { key: 'risk', label: 'Orders at risk', hint: 'Overdue or due today' },
];
const TAB_DEFS = [
  { path: '/overview', label: 'Overview', icon: <DashboardOutlined /> },
  { path: '/orders', label: 'Orders', icon: <ProfileOutlined /> },
  { path: '/bom', label: 'Materials', icon: <ContainerOutlined /> },
  { path: '/analytics', label: 'Analytics', icon: <BarChartOutlined /> },
  { path: '/customize', label: 'Customize', icon: <SlidersOutlined /> },
  { path: '/automacoes', label: 'Automations', icon: <ThunderboltOutlined /> },
];
export default function ProductionApp() {
  const { token } = theme.useToken();
  const locale = useLocale();
  const NOUN = useMemo<Noun>(() => ({ one: t('order'), many: t('work orders'), add: t('New work order'), gender: 'f', qty: t('Planned quantity'), amount: t('Order value') }), [locale]);
  const WIDGETS = useMemo(() => WIDGET_DEFS.map((w) => ({ ...w, label: t(w.label), hint: t(w.hint) })), [locale]);
  const TABS = useMemo(() => TAB_DEFS.map((tab) => ({ ...tab, label: t(tab.label) })), [locale]);
  const WO_CSV_HEADER = useMemo(() => [t('Number'), t('Title'), t('Product'), t('Stage'), t('Owner'), t('Due date'), t('Planned'), t('Produced'), t('Scrap'), t('Station')], [locale]);
  const { path } = useAppRoute();
  const phone = usePhone();
  const { config, update, reset, refetch: reloadConfig } = useConfig('work_orders');
  // A mistyped id must not reach the uuid query arg, which would fail the whole board.
  const focusId = path.match(/^\/orders\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i)?.[1]?.toLowerCase();
  const baseStore = useBoard(orderApi, focusId);
  const move = useCallback(async (id: string, stage: string, label: string) => {
    const row = (baseStore.rows as OrderRow[]).find((r) => r.id === id);
    if (!row) return;
    if (stage === 'concluida' && row.bom && !row.sales_order_line_id) {
      await completeWorkOrderWithStock(row, () => baseStore.refetch());
      return;
    }
    if (stage === 'producao' && row.bom) {
      const req = requiredMaterials(row.bom as BomSnapshot, Number(row.qty) || 0);
      if (req.length) {
        try {
          const stock = await query<StockAvailRow>('bom_stock', { work_order_id: row.id });
          const shorts = materialAvailability(req, stock.rows).filter((r) => r.status === 'short');
          if (shorts.length) {
            const ok = await new Promise<boolean>((resolve) => {
              Modal.confirm({
                title: t('Missing materials'),
                content: (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {shorts.map((s) => (
                      <li key={`${s.sku}-${s.name}`}>{t('{{name}} ({{sku}}): short {{qty}}', { name: s.name, sku: s.sku, qty: formatQty(s.short) })}</li>
                    ))}
                  </ul>
                ),
                okText: t('Start anyway'),
                cancelText: t('Cancel'),
                onOk: () => resolve(true),
                onCancel: () => resolve(false),
              });
            });
            if (!ok) return;
          }
        } catch { /* ponytail: shortage warning only when stock query works */ }
      }
    }
    const done = await run('move_work_order', { id, stage }, t('Moved to {{stage}}', { stage: label }));
    if (done) await baseStore.refetch();
  }, [baseStore.rows, baseStore.refetch]);
  const store = { ...baseStore, move };
  const bomsQ = useQuery<BomRow>('boms_list', {});
  const stationsQ = useQuery<StationRow>('stations_status', {});
  const canStationsQ = useQuery<{ allowed: boolean }>('can_manage_stations', {}); // save_station requires production-manager
  const downtimeQ = useQuery<DowntimeRow>('downtime_by_cause', {});
  const stations = useMemo(() => stationsQ.rows.map(toStation), [stationsQ.rows]);
  const downtime = useMemo(() => downtimeRows(downtimeQ.rows), [downtimeQ.rows]);
  const rows = store.rows as OrderRow[];
  const doneKeys = useMemo(() => config.stages.filter((s) => s.done).map((s) => s.key), [config.stages]);
  const firstStage = config.stages[0]?.key ?? 'planejada';
  const boms = bomsQ.rows;
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => store.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [store.items]);
  const open = store.items.filter((i) => !doneKeys.includes(i.stage));
  const risk = open.filter((i) => i.due && i.due <= day(0)).slice(0, 5);
  const late = lateOrders(rows, doneKeys).length;
  const running = stations.filter((s) => s.status === 'running').length;
  const active = rows.filter((r) => r.stage === 'producao' || r.stage === 'inspecao');
  const downTotal = downtime.reduce((a, d) => a + d.value, 0);
  const reload = () => { reloadConfig(); store.refetch(); stationsQ.refetch(); downtimeQ.refetch(); bomsQ.refetch(); };
  const empty = !store.loading && !stationsQ.loading && !store.error && !stationsQ.error && !rows.length && !stations.length;
  const stageLabel = useCallback((key: string) => config.stages.find((s) => s.key === key)?.label ?? key, [config.stages]);
  const woCsvRows = useCallback((items: Item[]) => {
    const byId = new Map(rows.map((r) => [r.id, r]));
    return items.map((i) => {
      const f = i.fields ?? {};
      return [
        byId.get(i.id)?.number ?? '',
        i.title,
        f[t('Product')] ?? '',
        stageLabel(i.stage),
        i.owner ?? '',
        i.due ? dayjs(i.due).format('DD/MM/YYYY') : '',
        f[t('Planned')] ?? '',
        f[t('Produced')] ?? '',
        f[t('Scrap')] ?? '',
        f[t('Station')] ?? '',
      ];
    });
  }, [rows, stageLabel]);

  return (
    <ConfigProvider key={locale} locale={antdLocale(locale)} form={{ validateMessages: validateMessages(locale) }}>
      <App>
        <style>{kitCss(token, LOOK)}{css}{PRINT_CSS}</style>
        <Shell title={t('Production')} tabs={TABS.map((t) => (t.path === '/orders' ? { ...t, badge: store.items.filter((i) => i.stage === 'inspecao').length } : t))} current={current} phone={phone}>
          {(store.error || stationsQ.error || downtimeQ.error) && (
            <Panel title={t('Error loading')}><p className="k-muted">{t('Could not read the data.')} <Button size="small" onClick={reload}>{t('Retry')}</Button></p></Panel>
          )}
          {empty && current === '/overview' && (
            <Panel title={t('No work orders yet')}>
              <p className="k-muted">{t('Create stations in Customize and work orders to track the shop floor.')}</p>
              <Button type="primary" style={{ marginTop: 12 }} onClick={() => navigateApp('/orders')}>{NOUN.add}</Button>
            </Panel>
          )}
          {current === '/overview' && (
            <>
              {show('floor') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>{t('Shop floor')}</h2><p>{t('The ring and conveyor show the progress of the current order at each station.')}</p></div>
                    <span className="k-live">{t('{{running}} of {{total}} stations producing', { running, total: stations.length })}</span>
                  </div>
                  <Floor stations={stations} />
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label={t('Open work orders')} value={open.length} />
                  <Metric label={t('Scrap')} value={scrapPct(rows)} format={(n) => `${num(n, 1)}%`} />
                  <Metric label={t('Late orders')} value={late} />
                  <Metric label={t('Stopped stations')} value={stations.filter((s) => s.status === 'down').length} />
                </div>
              )}
              {(show('output') || show('downtime')) && (
                <div className="k-grid2">
                  {show('output') && <Panel title={t('Order progress in production and inspection')}>{active.length ? <HBars rows={active.map((r) => ({ label: r.title, value: r.progress }))} format={(n) => `${n}%`} /> : <p className="k-muted">{t('No orders in production.')}</p>}</Panel>}
                  {show('downtime') && (
                    <Panel title={t('Downtime this week (min)')}>
                      {downTotal ? <><HBars rows={downtime} /><p className="pr-sum">{t('{{n}} min total; {{cause}} is the biggest cause ({{pct}}%).', { n: num(downTotal), cause: downtime[0].label.toLowerCase(), pct: num((downtime[0].value / downTotal) * 100) })}</p></> : <p className="k-muted">{t('No downtime recorded this week.')}</p>}
                    </Panel>
                  )}
                </div>
              )}
              {show('risk') && (
                <Panel title={t('Orders at risk')}>
                  <ul className="pr-risk">
                    {risk.map((i) => <li key={i.id}><span><b>{i.title}</b><small>{i.owner ?? t('Unassigned')} · {i.sub}</small></span><time className="k-late">{fmtDate(i.due)}</time></li>)}
                    {!risk.length && <li className="k-muted">{t('No orders at risk.')}</li>}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/orders' && (
            <Collection
              initialOpen={focusId}
              store={store}
              config={config}
              noun={NOUN}
              phone={phone}
              doneStage="concluida"
              toolbar={(shown) => (
                <div className="pr-orders-toolbar">
                  <OrdersBomToolbar boms={boms} firstStage={firstStage} onCreated={() => store.refetch()}>
                    <Button
                      icon={<DownloadOutlined />}
                      aria-label={t('Export CSV')}
                      disabled={!shown.length}
                      onClick={() => exportCsv(`work-orders-${dayjs().format('YYYY-MM-DD')}.csv`, WO_CSV_HEADER, woCsvRows(shown))}
                    >
                      {t('Export CSV')}
                    </Button>
                  </OrdersBomToolbar>
                </div>
              )}
              extra={(item) => {
                const row = rows.find((r) => r.id === item.id);
                const locked = row ? doneKeys.includes(row.stage) || row.stage === 'cancelada' : false;
                return (
                  <>
                    {row && <WorkOrderFlow row={row} onChanged={() => store.refetch()} />}
                    {row && <WorkOrderBomSelect row={row} boms={boms} locked={locked} onChanged={() => store.refetch()} />}
                    {row && <WorkOrderStockSync row={row} onChanged={() => store.refetch()} />}
                    {row && <WorkOrderStockPanel row={row} />}
                    <Button icon={<PrinterOutlined />} onClick={() => window.print()} style={{ marginTop: 12 }}>{t('Print')}</Button>
                    <PrintSheet row={row} stageLabel={stageLabel(item.stage)} />
                  </>
                );
              }}
            />
          )}
          {current === '/bom' && (
            <BomsPanel boms={boms} loading={bomsQ.loading} error={bomsQ.error} refetch={bomsQ.refetch} firstStage={firstStage} onOrderCreated={() => store.refetch()} />
          )}
          {current === '/analytics' && (
            <>
              <Panel title={t('Scrap by order (% produced)')}>
                {scrapByOrder(rows).length ? <HBars rows={scrapByOrder(rows)} format={(n) => `${num(n, 1)}%`} /> : <p className="k-muted">{t('No orders with recorded production.')}</p>}
              </Panel>
              <Panel title={t('Downtime minutes by cause (week)')}>{downTotal ? <HBars rows={downtime} /> : <p className="k-muted">{t('No downtime recorded this week.')}</p>}</Panel>
            </>
          )}
          {current === '/customize' && (
            <>
              {canStationsQ.rows[0]?.allowed && <div className="k-pers pr-stations"><StationEditor stations={stations} refetch={stationsQ.refetch} /></div>}
              <Personalize config={config} update={update} reset={reset} widgets={WIDGETS} counts={counts} noun={NOUN} />
            </>
          )}
          {current === '/automacoes' && (
            <Panel title={t('Automations')}>
              <p className="k-muted" style={{ marginTop: 0 }}>{t('Subscriptions, recent deliveries, and events this app publishes.')}</p>
              <AutomationsPanel />
            </Panel>
          )}
        </Shell>
      </App>
    </ConfigProvider>
  );
}

const css = `
.pr-orders-toolbar { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
.pr-stock-sync { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.pr-stations { margin-bottom: 20px; } .pr-stations .k-addfield { margin-top: 14px; }
.pr-floor { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); }
.pr-lane { display: flex; gap: 14px; align-items: center; padding: 14px; border-radius: 14px; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.09); }
.pr-lane.pr-down { border-color: color-mix(in srgb, var(--st) 70%, transparent); background: color-mix(in srgb, var(--st) 10%, transparent); }
.pr-body { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 6px; }
.pr-top { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; } .pr-top b { font-size: 15px; }
.pr-st { font-size: 12px; color: var(--st); display: inline-flex; gap: 5px; align-items: center; white-space: nowrap; } .pr-st i { font-style: normal; font-size: 10px; }
.pr-op { font-size: 13px; color: rgba(243,245,247,.75); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr-note { font-size: 12px; color: var(--st); }
.pr-belt { position: relative; height: 20px; border-radius: 6px; background: rgba(255,255,255,.08); overflow: hidden; }
.pr-belt i { position: absolute; inset: 0 auto 0 0; background: repeating-linear-gradient(135deg, var(--st) 0 8px, color-mix(in srgb, var(--st) 62%, #000) 8px 16px); background-size: 22.6px 22.6px; transition: width 1s cubic-bezier(.2,.8,.2,1); }
.pr-running .pr-belt i { animation: pr-belt 1.1s linear infinite; }
@keyframes pr-belt { to { background-position: 22.6px 0; } }
.pr-belt span { position: relative; display: block; text-align: right; padding-right: 8px; font-size: 11px; line-height: 20px; text-shadow: 0 1px 2px rgba(0,0,0,.6); }
.pr-risk { list-style: none; margin: 0; padding: 0; } .pr-risk li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(128,128,128,.18); }
.pr-risk li:last-child { border: 0; } .pr-risk small { display: block; opacity: .65; } .pr-risk time { font-weight: 600; white-space: nowrap; }
@media (min-width: 1100px) { .pr-sum { margin-top: 22px; } }
.pr-sum { margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(128,128,128,.18); font-size: 13px; opacity: .75; }
@media (max-width: 767px) { .pr-floor { grid-template-columns: 1fr; } .pr-lane { padding: 12px; } }
.pr-bom-rows { display: flex; flex-direction: column; gap: 8px; margin-bottom: 8px; }
.pr-bom-row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 72px 56px 32px; gap: 6px; align-items: center; }
.pr-wo-bom { margin-bottom: 8px; max-width: 100%; overflow: hidden; }
.pr-wo-bom .ant-table { font-size: 12px; }
@media (max-width: 767px) {
  .pr-bom-row { grid-template-columns: 1fr 1fr; }
  .pr-bom-row > :last-child { grid-column: 2; justify-self: end; }
}
`;
