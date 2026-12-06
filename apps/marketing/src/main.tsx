import { useMemo } from 'react';
import { App, Button, ConfigProvider, theme } from 'antd';
import { AppstoreOutlined, BarChartOutlined, DashboardOutlined, SlidersOutlined } from '@ant-design/icons';
import { navigateApp, useAppRoute, useQuery } from '@flutics/sdk';
import { AreaChart, Funnel, HBars, Metric, brl, num, pct } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, fmtDate, usePhone, type Noun } from './kit/workspace';
import { seedDemo, useBoard, useConfig } from './kit/backend';
import { campaignApi, costPerLead, funnel, sum, toFlights, weeklyLeads, type PerfRow, type WeekRow } from './model';
import { FlightDeck } from './Hero';
import { ptBR } from './kit/locale';

const NOUN: Noun = { one: 'campanha', many: 'campanhas', add: 'Nova campanha', amount: 'Orçamento' };
const WIDGETS = [
  { key: 'flight', label: 'Linha do tempo das campanhas', hint: 'Faixa escura no topo' },
  { key: 'kpis', label: 'Indicadores', hint: 'Leads, investimento, custo por lead e retorno' },
  { key: 'leads', label: 'Leads por semana', hint: 'Evolução por canal' },
  { key: 'funnel', label: 'Funil de conversão', hint: 'Do alcance ao pedido' },
  { key: 'cpl', label: 'Custo por lead', hint: 'Comparação entre canais' },
  { key: 'next', label: 'Próximas entregas', hint: 'O que vence primeiro' },
];
const LOOK = { accent: '#B0286B', accentDark: '#F06AA6', ink: '#1E0A18', ink2: '#4A1537' };
const TABS = [
  { path: '/overview', label: 'Visão geral', icon: <DashboardOutlined /> },
  { path: '/campaigns', label: 'Campanhas', icon: <AppstoreOutlined /> },
  { path: '/analytics', label: 'Análises', icon: <BarChartOutlined /> },
  { path: '/customize', label: 'Personalizar', icon: <SlidersOutlined /> },
];
const compactBRL = (n: number) => brl(n, true);

export default function MarketingApp() {
  const { token } = theme.useToken();
  const { path } = useAppRoute();
  const phone = usePhone();
  const { config, update, reset } = useConfig('campaigns');
  const store = useBoard(campaignApi);
  const perfQ = useQuery<PerfRow>('channel_performance', {});
  const weekQ = useQuery<WeekRow>('leads_by_week', { weeks: 12 });
  const perf = perfQ.rows;
  const weekly = useMemo(() => weeklyLeads(weekQ.rows), [weekQ.rows]);
  const flights = useMemo(() => toFlights(store.rows), [store.rows]);
  const steps = useMemo(() => funnel(perf), [perf]);
  const leads4w = weekly.total.slice(-4).reduce((a, v) => a + v, 0);
  const spend = sum(perf, 'spend_minor');
  const reload = () => { store.refetch(); perfQ.refetch(); weekQ.refetch(); };
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => store.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [store.items]);
  const upcoming = [...store.items].filter((i) => i.stage !== 'no_ar').sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '')).slice(0, 5);
  const leadSeries = weekly.byChannel.map((c) => ({ name: c.label, color: c.color, data: c.data }));

  return (
    <ConfigProvider locale={ptBR}>
      <App>
        <style>{kitCss(token, LOOK)}{css}</style>
        <Shell title="Marketing" tabs={TABS} current={current} phone={phone}>
          {current === '/overview' && (
            <>
              {show('flight') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>Campanhas no ar e a caminho</h2><p>Cada barra mostra o período da campanha; o preenchimento é o orçamento já gasto.</p></div>
                    <span className="k-live">{store.items.filter((i) => i.stage === 'no_ar').length} no ar agora</span>
                  </div>
                  <div className="mk-scroll">{flights.length ? <FlightDeck flights={flights} onPick={() => navigateApp('/campaigns')} /> : (
                    <p>{store.loading ? 'Carregando…' : 'Nenhuma campanha com período definido.'} {!store.loading && !store.rows.length && <Button size="small" onClick={() => seedDemo(reload)}>Carregar dados de demonstração</Button>}</p>
                  )}</div>
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Leads nas últimas 4 semanas" value={leads4w} spark={weekly.total} />
                  <Metric label="Investimento em 28 dias" value={spend} format={compactBRL} />
                  <Metric label="Custo por lead" value={sum(perf, 'leads') ? Math.round(spend / sum(perf, 'leads')) : 0} format={(n) => brl(n)} />
                  <Metric label="Pedidos em 28 dias" value={sum(perf, 'orders')} format={(n) => num(n)} />
                </div>
              )}
              {(show('leads') || show('funnel')) && (
                <div className="k-grid2">
                  {show('leads') && <Panel title="Leads por semana"><AreaChart label="Leads por semana e canal" labels={weekly.labels} series={leadSeries} height={262} /></Panel>}
                  {show('funnel') && <Panel title="Do alcance ao pedido"><Funnel steps={steps} /></Panel>}
                </div>
              )}
              {(show('cpl') || show('next')) && (
                <div className="k-grid2 k-even">
                  {show('cpl') && <Panel title="Custo por lead"><HBars rows={costPerLead(perf)} format={(n) => brl(n)} /></Panel>}
                  {show('next') && (
                    <Panel title="Próximas entregas">
                      <ul className="mk-next">
                        {upcoming.map((i) => <li key={i.id}><span><b>{i.title}</b><small>{i.owner ?? ''}</small></span><time>{fmtDate(i.due)}</time></li>)}
                      </ul>
                    </Panel>
                  )}
                </div>
              )}
            </>
          )}
          {current === '/campaigns' && <Collection store={store} config={config} noun={NOUN} phone={phone} doneStage="no_ar" />}
          {current === '/analytics' && (
            <>
              <div className="k-grid2">
                <Panel title="Leads e investimento"><AreaChart label="Leads por semana" labels={weekly.labels} series={[{ name: 'Leads', color: LOOK.accent, data: weekly.total }]} /></Panel>
                <Panel title="Funil de conversão"><Funnel steps={steps} /></Panel>
              </div>
              <div className="k-grid2 k-even">
                <Panel title="Total de leads por canal (12 semanas)"><HBars rows={weekly.byChannel.map((c) => ({ label: c.label, value: c.data.reduce((a, v) => a + v, 0), color: c.color }))} /></Panel>
                <Panel title="Conversão geral"><b className="mk-big">{pct(sum(perf, 'leads') ? (sum(perf, 'orders') / sum(perf, 'leads')) * 100 : 0, 1)}</b> dos leads viram pedido (últimos 28 dias).</Panel>
              </div>
            </>
          )}
          {current === '/customize' && <Personalize config={config} update={update} reset={reset} widgets={WIDGETS} counts={counts} noun={NOUN} />}
        </Shell>
      </App>
    </ConfigProvider>
  );
}

const css = `
.mk-track { overflow: hidden; }
.mk-scroll { overflow-x: auto; margin: 0 -4px; padding: 0 4px; }
.mk-deck { min-width: 720px; }
.mk-axis, .mk-row { display: grid; grid-template-columns: 200px 1fr; align-items: center; }
.mk-axis > div { position: relative; height: 22px; } .mk-axis i { position: absolute; transform: translateX(-50%); font-style: normal; font-size: 11px; color: rgba(243,245,247,.55); }
.mk-rows { position: relative; display: flex; flex-direction: column; gap: 2px; padding-bottom: 30px; }
.mk-row { all: unset; box-sizing: border-box; display: grid; grid-template-columns: 200px 1fr; align-items: center; cursor: pointer; height: 36px; border-radius: 8px; width: 100%; }
.mk-row:hover { background: rgba(255,255,255,.06); } .mk-row:focus-visible { outline: 2px solid #fff; }
.mk-name { display: flex; gap: 8px; align-items: center; font-size: 13px; padding-right: 10px; min-width: 0; } .mk-name b { font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.mk-name i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.mk-track { position: relative; height: 22px; border-left: 1px solid rgba(255,255,255,.1); }
.mk-bar { position: absolute; top: 2px; bottom: 2px; border: 1px solid; border-radius: 7px; overflow: hidden; transform-origin: left; transition: transform .8s cubic-bezier(.2,.8,.2,1); }
.mk-bar i { position: absolute; inset: 0 auto 0 0; opacity: .9; }
.mk-today { position: absolute; top: -4px; bottom: 0; width: 0; border-left: 1.5px dashed #fff; z-index: 1; pointer-events: none; }
.mk-today span { position: absolute; bottom: 0; left: 0; transform: translateX(-50%); font-size: 11px; line-height: 18px; background: #fff; color: #1E0A18; padding: 0 6px; border-radius: 8px; }
.mk-next { list-style: none; margin: 0; padding: 0; } .mk-next li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid ${'rgba(128,128,128,.18)'}; }
.mk-next li:last-child { border: 0; } .mk-next small { display: block; opacity: .65; } .mk-next time { white-space: nowrap; font-weight: 600; }
.mk-big { font-size: 28px; margin-right: 6px; }
`;
