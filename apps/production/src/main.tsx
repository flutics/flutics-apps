import { useMemo } from 'react';
import { App, ConfigProvider, theme } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { BarChartOutlined, DashboardOutlined, ProfileOutlined, SlidersOutlined } from '@ant-design/icons';
import { useAppRoute } from '@flutics/sdk';
import { AreaChart, HBars, Heat, Metric, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, day, fmtDate, useCollection, useConfig, usePhone, type Noun } from './kit/workspace';
import { ACTUAL, DAYS, DEFAULT_CONFIG, DOWNTIME, KPIS, OEE_COLS, OWNERS, PLAN, SCRAP, items, oeeHeat } from './data';
import { Floor } from './Hero';
import { StationEditor, useStations } from './Stations';

const NOUN: Noun = { one: 'ordem', many: 'ordens de produção', add: 'Nova ordem', amount: 'Valor da ordem' };
const WIDGETS = [
  { key: 'floor', label: 'Chão de fábrica', hint: 'Estações e ordens em andamento' },
  { key: 'kpis', label: 'Indicadores', hint: 'Produção, OEE, refugo e atrasos' },
  { key: 'output', label: 'Produção contra o plano', hint: 'Últimos 10 dias úteis' },
  { key: 'downtime', label: 'Paradas por causa', hint: 'Minutos na semana' },
  { key: 'risk', label: 'Ordens em risco', hint: 'Vencidas ou vencendo hoje' },
];
const LOOK = { accent: '#C46A0E', accentDark: '#F2A33A', ink: '#10181E', ink2: '#1F2F3A' };
const TABS = [
  { path: '/overview', label: 'Visão geral', icon: <DashboardOutlined /> },
  { path: '/orders', label: 'Ordens', icon: <ProfileOutlined /> },
  { path: '/analytics', label: 'Análises', icon: <BarChartOutlined /> },
  { path: '/customize', label: 'Personalizar', icon: <SlidersOutlined /> },
];

export default function ProductionApp() {
  const { token } = theme.useToken();
  const { path } = useAppRoute();
  const phone = usePhone();
  const { config, update, reset } = useConfig('production', DEFAULT_CONFIG);
  const store = useCollection(useMemo(items, []));
  const [stations, saveStations] = useStations();
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => store.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [store.items]);
  const risk = store.items.filter((i) => i.stage !== 'concluida' && i.due && i.due <= day(0)).slice(0, 5);
  const late = store.items.filter((i) => i.stage !== 'concluida' && i.due && i.due < day(0)).length;
  const running = stations.filter((s) => s.status === 'running').length;

  return (
    <ConfigProvider locale={ptBR}>
      <App>
        <style>{kitCss(token, LOOK)}{css}</style>
        <Shell title="Produção" tabs={TABS.map((t) => (t.path === '/orders' ? { ...t, badge: store.items.filter((i) => i.stage === 'inspecao').length } : t))} current={current} phone={phone}>
          {current === '/overview' && (
            <>
              {show('floor') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>Chão de fábrica</h2><p>O anel mostra o OEE de cada estação; a esteira, o avanço da ordem em curso.</p></div>
                    <span className="k-live">{running} de {stations.length} estações produzindo</span>
                  </div>
                  <Floor stations={stations} />
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Produzido hoje" value={KPIS.today.value} format={(n) => `${num(n)} un`} delta={KPIS.today.delta} spark={KPIS.today.spark} />
                  <Metric label="OEE geral" value={KPIS.oee.value} format={(n) => `${num(n, 1)}%`} delta={KPIS.oee.delta} spark={KPIS.oee.spark} />
                  <Metric label="Refugo" value={KPIS.scrap.value} format={(n) => `${num(n, 1)}%`} delta={KPIS.scrap.delta} goodWhenUp={false} spark={KPIS.scrap.spark} />
                  <Metric label="Ordens atrasadas" value={late} spark={KPIS.late.spark} />
                </div>
              )}
              {(show('output') || show('downtime')) && (
                <div className="k-grid2">
                  {show('output') && <Panel title="Produção contra o plano"><AreaChart label="Produção diária" labels={DAYS} height={250} series={[{ name: 'Plano', color: '#98A2B3', data: PLAN }, { name: 'Realizado', color: LOOK.accent, data: ACTUAL }]} /></Panel>}
                  {show('downtime') && <Panel title="Paradas da semana (min)"><HBars rows={DOWNTIME} /><p className="pr-sum">{num(DOWNTIME.reduce((a, d) => a + d.value, 0))} min no total; {num((DOWNTIME[0].value / DOWNTIME.reduce((a, d) => a + d.value, 0)) * 100)}% por {DOWNTIME[0].label.toLowerCase()}.</p></Panel>}
                </div>
              )}
              {show('risk') && (
                <Panel title="Ordens em risco">
                  <ul className="pr-risk">
                    {risk.map((i) => <li key={i.id}><span><b>{i.title}</b><small>{i.owner} · {i.sub}</small></span><time className="k-late">{fmtDate(i.due)}</time></li>)}
                    {!risk.length && <li className="k-muted">Nenhuma ordem em risco.</li>}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/orders' && <Collection store={store} config={config} noun={NOUN} owners={OWNERS} phone={phone} doneStage="concluida" />}
          {current === '/analytics' && (
            <>
              <div className="k-grid2 k-even">
                <Panel title="OEE por estação e dia"><Heat rows={oeeHeat(stations)} cols={OEE_COLS} format={(n) => `${n}`} /></Panel>
                <Panel title="Refugo diário (%)"><AreaChart label="Refugo diário" labels={DAYS} height={230} format={(n) => `${num(n, 1)}%`} series={[{ name: 'Refugo', color: '#D64545', data: SCRAP }]} /></Panel>
              </div>
              <Panel title="OEE médio por estação"><HBars rows={stations.filter((s) => s.oee !== undefined).map((s) => ({ label: s.name, value: s.oee! }))} format={(n) => `${n}%`} /></Panel>
            </>
          )}
          {current === '/customize' && (
            <>
              <div className="k-pers pr-stations"><StationEditor stations={stations} save={saveStations} /></div>
              <Personalize config={config} update={update} reset={reset} widgets={WIDGETS} counts={counts} noun={NOUN} />
            </>
          )}
        </Shell>
      </App>
    </ConfigProvider>
  );
}

const css = `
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
`;
