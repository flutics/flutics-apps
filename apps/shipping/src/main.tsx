import { useMemo } from 'react';
import { App, Button, ConfigProvider, theme } from 'antd';
import {
  BarChartOutlined,
  CarOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  SlidersOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { AutomationsPanel } from './flutics-ui';
import { navigateApp, useAppRoute, useQuery } from '@flutics/sdk';
import { AreaChart, Funnel, HBars, Heat, Metric, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, fmtDate, usePhone, type Noun } from './kit/workspace';
import { useBoard, useConfig } from './kit/backend';
import { DOCK_COLS, costByCarrier, dispatchedToday, dockHeat, flow, freightPerKg, funnel, onTimePct, shipmentApi, type DeliveryRow, type DepartureRow, type PerfRow, type ShipmentRow } from './model';
import { Board } from './Hero';
import { CarrierFields, Deliveries, TrackingTimeline, isOwnFleet } from './tracking';
import { ptBR } from './kit/locale';

const NOUN: Noun = { one: 'remessa', many: 'remessas', add: 'Nova remessa', gender: 'f', amount: 'Valor da carga' };
const WIDGETS = [
  { key: 'board', label: 'Painel de saídas', hint: 'Próximas coletas por doca' },
  { key: 'kpis', label: 'Indicadores', hint: 'Despachos, trânsito, prazo e frete' },
  { key: 'flow', label: 'Despachos e entregas', hint: 'Últimos 10 dias úteis' },
  { key: 'carriers', label: 'Entrega no prazo por transportadora', hint: 'Comparação entre parceiros' },
  { key: 'issues', label: 'Ocorrências abertas', hint: 'Remessas que precisam de ação' },
];
const LOOK = { accent: '#13788C', accentDark: '#4CC9E5', ink: '#071E2A', ink2: '#0E3A4D' };
const TABS = [
  { path: '/overview', label: 'Visão geral', icon: <DashboardOutlined /> },
  { path: '/shipments', label: 'Remessas', icon: <CarOutlined /> },
  { path: '/deliveries', label: 'Entregas', icon: <CheckSquareOutlined /> },
  { path: '/analytics', label: 'Análises', icon: <BarChartOutlined /> },
  { path: '/customize', label: 'Personalizar', icon: <SlidersOutlined /> },
  { path: '/automacoes', label: 'Automações', icon: <ThunderboltOutlined /> },
];

export default function ShippingApp() {
  const { token } = theme.useToken();
  const { path } = useAppRoute();
  const phone = usePhone();
  const { config, update, reset, refetch: reloadConfig } = useConfig('shipments');
  // A mistyped id must not reach the uuid query arg, which would fail the whole board.
  const focusId = path.match(/^\/shipments\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i)?.[1]?.toLowerCase();
  const store = useBoard(shipmentApi, focusId);
  const departures = useQuery<DepartureRow>('departures_board', {});
  const perf = useQuery<PerfRow>('carrier_performance', {});
  const mine = useQuery<DeliveryRow>('my_deliveries', {});
  const rows = store.rows as ShipmentRow[];
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => store.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [store.items]);
  const issues = rows.filter((r) => r.stage === 'ocorrencia');
  const days = useMemo(() => flow(rows), [rows]);
  const steps = useMemo(() => funnel(rows), [rows]);
  const heat = useMemo(() => dockHeat(rows), [rows]);
  const cost = useMemo(() => costByCarrier(rows), [rows]);
  const carriers = perf.rows.map((p) => ({ label: p.name, value: Number(p.on_time_pct ?? 0), note: p.avg_days == null ? undefined : `${num(Number(p.avg_days), 1)} dias em média` }));
  const reload = () => { reloadConfig(); store.refetch(); departures.refetch(); perf.refetch(); mine.refetch(); };
  const empty = !store.loading && !rows.length;
  const funnelEl = steps[0].value ? <Funnel steps={steps} /> : <p className="k-muted">Sem remessas.</p>;

  return (
    <ConfigProvider locale={ptBR}>
      <App>
        <style>{kitCss(token, LOOK)}{css}</style>
        <Shell title="Expedição" tabs={TABS.map((t) => (t.path === '/shipments' ? { ...t, badge: issues.length } : t))} current={current} phone={phone}>
          {empty && current === '/overview' && (
            <Panel title="Nenhuma remessa ainda">
              <p className="k-muted">Cadastre remessas para acompanhar coletas, entregas e fretes.</p>
              <Button type="primary" style={{ marginTop: 12 }} onClick={() => navigateApp('/shipments')}>{NOUN.add}</Button>
            </Panel>
          )}
          {current === '/overview' && (
            <>
              {show('board') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>Saídas de hoje</h2><p>Horários de coleta por doca. Toque em uma linha para abrir as remessas.</p></div>
                    <span className="k-live">{store.items.filter((i) => i.stage === 'coleta').length} cargas aguardando coleta</span>
                  </div>
                  <Board rows={departures.rows} onPick={() => navigateApp('/shipments')} />
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Despachados hoje" value={dispatchedToday(rows)} spark={days.dispatched} />
                  <Metric label="Em trânsito" value={rows.filter((r) => r.stage === 'transito').length} />
                  <Metric label="Entregas no prazo (30 dias)" value={onTimePct(perf.rows)} format={(n) => `${num(n, 1)}%`} />
                  <Metric label="Frete por kg" value={freightPerKg(rows) / 100} format={(n) => `R$ ${num(n, 2)}`} goodWhenUp={false} />
                </div>
              )}
              {(show('flow') || show('carriers')) && (
                <div className="k-grid2">
                  {show('flow') && <Panel title="Despachos e entregas"><AreaChart label="Despachos e entregas por dia" labels={days.labels} height={240} series={[{ name: 'Despachados', color: LOOK.accent, data: days.dispatched }, { name: 'Entregues', color: '#2FBF71', data: days.delivered }]} /></Panel>}
                  {show('carriers') && <Panel title="Entrega no prazo">{carriers.length ? <HBars rows={carriers} format={(n) => `${n}%`} /> : <p className="k-muted">Nenhuma entrega nos últimos 30 dias.</p>}</Panel>}
                </div>
              )}
              {show('issues') && (
                <Panel title="Ocorrências abertas">
                  <ul className="sh-issues">
                    {issues.map((i) => <li key={i.id}><span><b>{i.title}</b><small>{[i.destination_city, i.destination_uf].filter(Boolean).join(', ')} · {i.issue ?? 'Sem descrição'}</small></span><time className="k-late">{fmtDate(i.due_date ?? undefined)}</time></li>)}
                    {!issues.length && <li className="k-muted">Nenhuma ocorrência aberta.</li>}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/shipments' && <Collection initialOpen={focusId} store={store} config={config} noun={NOUN} phone={phone} doneStage="entregue" extra={(i) => (isOwnFleet(i) ? <TrackingTimeline item={i} /> : <CarrierFields row={rows.find((r) => r.id === i.id)} refetch={store.refetch} />)} />}
          {current === '/deliveries' && <Deliveries rows={mine.rows} reload={reload} />}
          {current === '/analytics' && (
            <>
              <div className="k-grid2 k-even">
                <Panel title="Cargas por doca e dia da semana">{heat.length ? <Heat rows={heat} cols={DOCK_COLS} /> : <p className="k-muted">Nenhuma coleta com doca definida.</p>}</Panel>
                <Panel title="Frete por quilo (R$)">{cost.length ? <HBars rows={cost} format={(n) => `R$ ${num(n / 100, 2)}`} /> : <p className="k-muted">Sem fretes registrados.</p>}</Panel>
              </div>
              <Panel title="Do pedido liberado à entrega">{funnelEl}</Panel>
            </>
          )}
          {current === '/customize' && <Personalize config={config} update={update} reset={reset} widgets={WIDGETS} counts={counts} noun={NOUN} />}
          {current === '/automacoes' && (
            <Panel title="Automações">
              <p className="k-muted" style={{ marginTop: 0 }}>Inscrições, entregas recentes e eventos que este app publica.</p>
              <AutomationsPanel />
            </Panel>
          )}
        </Shell>
      </App>
    </ConfigProvider>
  );
}

const css = `
.sh-carrier-form { display: grid; gap: 10px; margin-bottom: 16px; } .sh-carrier-form label { display: grid; gap: 4px; font-size: 13px; } .sh-carrier-form .ant-select { width: 100%; }
.sh-run { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; } .sh-run li { border: 1px solid rgba(128,128,128,.22); border-radius: 14px; padding: 14px; display: grid; gap: 10px; }
.sh-run b { display: block; font-size: 16px; } .sh-run small { display: block; opacity: .7; } .sh-run p { margin: 0; font-size: 13px; opacity: .8; }
.sh-acts { display: flex; gap: 8px; flex-wrap: wrap; } .sh-acts > * { flex: 1 1 180px; }
.sh-board { display: flex; flex-direction: column; gap: 2px; font-variant-numeric: tabular-nums; }
.sh-row { all: unset; box-sizing: border-box; display: grid; grid-template-columns: 110px minmax(150px, 1.6fr) 1fr 90px minmax(130px, 1fr); gap: 14px; align-items: center; padding: 10px 12px; border-radius: 10px; width: 100%; cursor: pointer; }
.sh-row:not(.sh-head):hover { background: rgba(255,255,255,.07); } .sh-row:focus-visible { outline: 2px solid #fff; }
.sh-head { cursor: default; font-size: 12px; color: rgba(243,245,247,.55); padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,.12); border-radius: 0; margin-bottom: 4px; }
.sh-time { font-size: 24px; font-weight: 600; letter-spacing: .02em; color: #FFD479; }
.sh-flap { display: inline-flex; gap: 2px; } .sh-ch { display: inline-block; min-width: 15px; text-align: center; background: linear-gradient(#0003 49%, #0000 50%), #0b2f40; border-radius: 4px; padding: 0 3px; transform-origin: 50% 50%; animation: sh-flip .55s cubic-bezier(.3,.7,.3,1) both; }
@keyframes sh-flip { 0% { transform: rotateX(-90deg); opacity: 0; } 60% { transform: rotateX(12deg); opacity: 1; } 100% { transform: none; } }
.sh-dest b { display: block; font-size: 15px; } .sh-dest small, .sh-state small { display: block; font-size: 12px; color: rgba(243,245,247,.6); }
.sh-carrier, .sh-dock { font-size: 14px; color: rgba(243,245,247,.85); }
.sh-dock { font-weight: 600; }
.sh-state { font-size: 14px; display: grid; grid-template-columns: auto 1fr; column-gap: 8px; align-items: center; } .sh-state small { grid-column: 2; }
.sh-state i { width: 10px; height: 10px; background: #98A2B3; border-radius: 50%; grid-row: 1; }
.sh-go .sh-state { color: #5BE2A5; } .sh-go .sh-state i { background: #5BE2A5; animation: sh-blink 1.2s steps(2) infinite; }
.sh-ok .sh-state i { background: #5BE2A5; border-radius: 2px; }
.sh-wait .sh-state i { background: #FFD479; border-radius: 0; transform: rotate(45deg) scale(.85); }
.sh-late .sh-state { color: #FF8B8F; } .sh-late .sh-state i { background: #FF8B8F; clip-path: polygon(50% 0, 100% 100%, 0 100%); border-radius: 0; }
@keyframes sh-blink { 50% { opacity: .25; } }
.sh-issues { list-style: none; margin: 0; padding: 0; } .sh-issues li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(128,128,128,.18); }
.sh-issues li:last-child { border: 0; } .sh-issues small { display: block; opacity: .65; } .sh-issues time { font-weight: 600; white-space: nowrap; }
@media (max-width: 767px) {
  .sh-row { grid-template-columns: 84px 1fr auto; gap: 10px; } .sh-head { display: none; } .sh-time { font-size: 18px; }
  .sh-carrier, .sh-dock { display: none; } .sh-ch { min-width: 11px; padding: 0 2px; }
}
`;
