import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { App, ConfigProvider, theme } from 'antd';
import { AuditOutlined, BarChartOutlined, DashboardOutlined, FileProtectOutlined, SlidersOutlined } from '@ant-design/icons';
import { navigateApp, useAppRoute, useQuery } from '@flutics/sdk';
import { AreaChart, HBars, Heat, Metric, brl, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, fmtDate, usePhone, type Noun } from './kit/workspace';
import { run, seedDemo, useBoard, useConfig } from './kit/backend';
import { MATTER_STAGES, RISK_COLS, byKind, contractApi, exposureByQuarter, matterApi, riskHeat, toContracts, toDuty, type ObligationRow, type RadarRow } from './model';
import { Radar, Selected } from './Hero';
import { ptBR } from './kit/locale';

const NOUN: Noun = { one: 'contrato', many: 'contratos', add: 'Novo contrato', amount: 'Valor' };
const MATTER_NOUN: Noun = { one: 'processo', many: 'processos', add: 'Novo processo', amount: 'Exposição' };
const WIDGETS = [
  { key: 'radar', label: 'Radar de vencimentos', hint: 'Contratos por prazo e risco' },
  { key: 'kpis', label: 'Indicadores', hint: 'Contratos, vencimentos, valor e processos' },
  { key: 'exposure', label: 'Valor sob contrato', hint: 'Evolução por trimestre' },
  { key: 'kinds', label: 'Valor por tipo', hint: 'Fornecimento, serviços, locação' },
  { key: 'duties', label: 'Obrigações da semana', hint: 'Prazos que exigem ação' },
];
const LOOK = { accent: '#8A2B43', accentDark: '#E48AA0', ink: '#1E0D14', ink2: '#431A2A' };
const TABS = [
  { path: '/overview', label: 'Visão geral', icon: <DashboardOutlined /> },
  { path: '/contracts', label: 'Contratos', icon: <FileProtectOutlined /> },
  { path: '/matters', label: 'Processos', icon: <AuditOutlined /> },
  { path: '/analytics', label: 'Análises', icon: <BarChartOutlined /> },
  { path: '/customize', label: 'Personalizar', icon: <SlidersOutlined /> },
];

export default function LegalApp() {
  const { token } = theme.useToken();
  const { path } = useAppRoute();
  const phone = usePhone();
  const { config, update, reset } = useConfig('contracts');
  const store = useBoard(contractApi);
  const lawsuits = useBoard(matterApi);
  const radar = useQuery<RadarRow>('expiry_radar', { horizon_days: 180 });
  const dutyQ = useQuery<ObligationRow>('obligations_due', {});
  const [sel, setSel] = useState('');
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => store.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [store.items]);
  const matterConfig = useMemo(() => ({ ...config, stages: MATTER_STAGES, fields: [] }), [config]);
  const upcoming = useMemo(() => toContracts(radar.rows), [radar.rows]);
  const chosen = upcoming.find((c) => c.id === sel) ?? upcoming[0];
  const soon = upcoming.filter((c) => c.endIn <= 90).length;
  const live = store.rows.filter((r) => r.stage === 'vigente');
  const kinds = useMemo(() => byKind(store.rows), [store.rows]);
  const exposure = useMemo(() => exposureByQuarter(store.rows), [store.rows]);
  const duties = dutyQ.rows.map(toDuty);
  const completeDuty = async (id: string) => { if (await run('complete_obligation', { id, done: true }, 'Obrigação cumprida')) dutyQ.refetch(); };
  const reload = () => { store.refetch(); lawsuits.refetch(); radar.refetch(); dutyQ.refetch(); };

  return (
    <ConfigProvider locale={ptBR}>
      <App>
        <style>{kitCss(token, LOOK)}{css}</style>
        <Shell title="Jurídico" tabs={TABS} current={current} phone={phone}>
          {current === '/overview' && (
            <>
              {show('radar') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>Vencimentos de contratos</h2><p>Quanto mais perto do centro, mais próximo o fim do contrato. O tamanho do ponto é o valor; o formato e a cor, o risco.</p></div>
                    <span className="k-live">{soon} vencem em até 90 dias</span>
                  </div>
                  <div className="lg-stage">
                    <Radar contracts={upcoming} selected={chosen?.id ?? ''} onSelect={setSel} />
                    {chosen ? <Selected c={chosen} onOpen={() => navigateApp('/contracts')} /> : (
                      <div className="lg-sel"><p>{radar.loading ? 'Carregando…' : 'Nenhum contrato vigente vence nos próximos 180 dias.'}</p>
                        {!radar.loading && !store.rows.length && <button className="lg-open" onClick={() => seedDemo(reload)}>Carregar dados de demonstração</button>}
                      </div>
                    )}
                  </div>
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Contratos vigentes" value={live.length} />
                  <Metric label="Vencem em 90 dias" value={soon} />
                  <Metric label="Valor sob contrato" value={Number(live.reduce((a, r) => a + Number(r.amount_minor), 0))} format={(n) => brl(n, true)} />
                  <Metric label="Processos ativos" value={lawsuits.rows.filter((r) => r.status !== 'closed').length} />
                </div>
              )}
              {(show('exposure') || show('kinds')) && (
                <div className="k-grid2">
                  {show('exposure') && <Panel title="Valor sob contrato"><AreaChart label="Valor sob contrato por trimestre" labels={exposure.map((q) => q.label)} height={230} format={(n) => brl(n, true)} series={[{ name: 'Valor', color: LOOK.accent, data: exposure.map((q) => q.value) }]} /></Panel>}
                  {show('kinds') && <Panel title="Valor por tipo de contrato"><HBars rows={kinds} format={(n) => brl(n, true)} /></Panel>}
                </div>
              )}
              {show('duties') && (
                <Panel title="Obrigações da semana">
                  <ul className="lg-duties">
                    {duties.map((o) => (
                      <li key={o.id}>
                        <span><b>{o.title}</b><small>{o.owner}</small></span>
                        <time className={o.due < dayjs().format('YYYY-MM-DD') ? 'k-late' : ''}>{fmtDate(o.due)}</time>
                        <button className="lg-open lg-done" onClick={() => completeDuty(o.id)}>Cumprida</button>
                      </li>
                    ))}
                    {!duties.length && <li><span className="k-muted">{dutyQ.loading ? 'Carregando…' : 'Nenhuma obrigação pendente nas próximas duas semanas.'}</span></li>}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/contracts' && <Collection store={store} config={config} noun={NOUN} phone={phone} doneStage="encerrado" />}
          {current === '/matters' && <Collection store={lawsuits} config={matterConfig} noun={MATTER_NOUN} phone={phone} doneStage="closed" />}
          {current === '/analytics' && (
            <div className="k-grid2 k-even">
              <Panel title="Contratos por tipo e risco"><Heat rows={riskHeat(store.rows)} cols={RISK_COLS} /></Panel>
              <Panel title="Valor por tipo"><HBars rows={kinds.map((b) => ({ ...b, note: `${num((b.value / (kinds.reduce((a, x) => a + x.value, 0) || 1)) * 100)}% do total` }))} format={(n) => brl(n, true)} /></Panel>
            </div>
          )}
          {current === '/customize' && <Personalize config={config} update={update} reset={reset} widgets={WIDGETS} counts={counts} noun={NOUN} />}
        </Shell>
      </App>
    </ConfigProvider>
  );
}

const css = `
.lg-stage { display: grid; gap: 20px; grid-template-columns: minmax(0, 1.7fr) minmax(260px, 1fr); align-items: center; }
.lg-radar { position: relative; aspect-ratio: 800 / 430; width: 100%; }
.lg-radar svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.lg-ring { fill: none; stroke: rgba(255,255,255,.16); stroke-width: 1.2; } .lg-spoke { stroke: rgba(255,255,255,.09); stroke-width: 1; }
.lg-rl { fill: rgba(243,245,247,.5); font-size: 13px; } .lg-kind { fill: rgba(243,245,247,.8); font-size: 15px; font-weight: 600; }
.lg-sweep { transform-box: view-box; transform-origin: 400px 410px; animation: lg-sweep 8s linear infinite; }
.lg-arm { stroke: rgba(255,255,255,.5); stroke-width: 1.5; }
@keyframes lg-sweep { from { transform: rotate(-90deg); } to { transform: rotate(90deg); } }
.lg-dot { all: unset; box-sizing: border-box; position: absolute; transform: translate(-50%, -50%); cursor: pointer; background: var(--rk); transition: transform .15s, box-shadow .15s; }
.lg-dot.lg-low, .lg-shape.lg-low { border-radius: 50%; } .lg-dot.lg-medium, .lg-shape.lg-medium { border-radius: 3px; rotate: 45deg; } .lg-dot.lg-high, .lg-shape.lg-high { clip-path: polygon(50% 0, 100% 100%, 0 100%); }
.lg-dot:hover { transform: translate(-50%, -50%) scale(1.15); }
.lg-dot.lg-on { box-shadow: 0 0 0 3px rgba(255,255,255,.95), 0 0 0 9px color-mix(in srgb, var(--rk) 35%, transparent); z-index: 2; }
.lg-dot.lg-high.lg-on { box-shadow: none; filter: drop-shadow(0 0 0 #fff) drop-shadow(0 0 8px var(--rk)); outline: none; }
.lg-dot:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.lg-sel { padding: 18px; border-radius: 14px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); display: flex; flex-direction: column; gap: 8px; }
.lg-sel h3 { margin: 0; font-size: 18px; letter-spacing: -.01em; } .lg-sel p { margin: 0; font-size: 14px; color: rgba(243,245,247,.75); }
.lg-sel dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 6px 0; } .lg-sel dt { font-size: 12px; color: rgba(243,245,247,.55); } .lg-sel dd { margin: 0; font-weight: 650; }
.lg-chip { display: inline-flex; gap: 8px; align-items: center; font-size: 13px; color: var(--rk); } .lg-shape { width: 10px; height: 10px; background: var(--rk); display: inline-block; }
.lg-warn { color: #FF9EA3 !important; } .lg-ok { color: #8BE8BB !important; }
.lg-open { all: unset; cursor: pointer; align-self: flex-start; margin-top: 6px; padding: 7px 14px; border-radius: 8px; background: #fff; color: #1E0D14; font-weight: 600; font-size: 14px; } .lg-open:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.lg-duties { list-style: none; margin: 0; padding: 0; } .lg-duties li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(128,128,128,.18); }

.lg-done { margin: 0 0 0 12px; align-self: center; background: transparent; border: 1px solid currentColor; color: inherit; padding: 4px 10px; font-size: 13px; }
.lg-duties li:last-child { border: 0; } .lg-duties small { display: block; opacity: .65; } .lg-duties time { font-weight: 600; white-space: nowrap; }
@media (max-width: 900px) { .lg-stage { grid-template-columns: 1fr; } }
@media (max-width: 767px) { .lg-kind, .lg-rl { font-size: 20px; } }
`;
