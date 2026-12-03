import { useMemo, useState } from 'react';
import { App, ConfigProvider, theme } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { AuditOutlined, BarChartOutlined, DashboardOutlined, FileProtectOutlined, SlidersOutlined } from '@ant-design/icons';
import { navigateApp, useAppRoute } from '@flutics/sdk';
import { AreaChart, HBars, Heat, Metric, brl, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, day, fmtDate, useCollection, useConfig, usePhone, type Noun } from './kit/workspace';
import { BY_KIND, CONTRACTS, DEFAULT_CONFIG, EXPOSURE, KPIS, MATTER_STAGES, OBLIGATIONS, OWNERS, QUARTERS, RISK_COLS, RISK_HEAT, contracts, matters } from './data';
import { Radar, Selected } from './Hero';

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
  const { config, update, reset } = useConfig('legal', DEFAULT_CONFIG);
  const store = useCollection(useMemo(contracts, []));
  const lawsuits = useCollection(useMemo(matters, []));
  const [sel, setSel] = useState('g1');
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => store.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [store.items]);
  const matterConfig = useMemo(() => ({ ...config, stages: MATTER_STAGES, fields: [] }), [config]);
  const chosen = CONTRACTS.find((c) => c.id === sel) ?? CONTRACTS[0];
  const soon = CONTRACTS.filter((c) => c.endIn <= 90).length;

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
                    <Radar selected={sel} onSelect={setSel} />
                    <Selected c={chosen} onOpen={() => navigateApp('/contracts')} />
                  </div>
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Contratos vigentes" value={KPIS.active.value} delta={KPIS.active.delta} spark={KPIS.active.spark} />
                  <Metric label="Vencem em 90 dias" value={KPIS.expiring.value} spark={KPIS.expiring.spark} />
                  <Metric label="Valor sob contrato" value={KPIS.value.value} format={(n) => brl(n, true)} delta={KPIS.value.delta} spark={KPIS.value.spark} />
                  <Metric label="Processos ativos" value={KPIS.matters.value} spark={KPIS.matters.spark} />
                </div>
              )}
              {(show('exposure') || show('kinds')) && (
                <div className="k-grid2">
                  {show('exposure') && <Panel title="Valor sob contrato"><AreaChart label="Valor sob contrato por trimestre" labels={QUARTERS.map((q, i) => `${q}/${i < 4 ? 25 : 26}`)} height={230} format={(n) => brl(n, true)} series={[{ name: 'Valor', color: LOOK.accent, data: EXPOSURE }]} /></Panel>}
                  {show('kinds') && <Panel title="Valor por tipo de contrato"><HBars rows={BY_KIND} format={(n) => brl(n, true)} /></Panel>}
                </div>
              )}
              {show('duties') && (
                <Panel title="Obrigações da semana">
                  <ul className="lg-duties">
                    {OBLIGATIONS.map((o) => <li key={o.id}><span><b>{o.title}</b><small>{o.owner}</small></span><time className={o.due < 0 ? 'k-late' : ''}>{fmtDate(day(o.due))}</time></li>)}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/contracts' && <Collection store={store} config={config} noun={NOUN} owners={OWNERS} phone={phone} doneStage="encerrado" />}
          {current === '/matters' && <Collection store={lawsuits} config={matterConfig} noun={MATTER_NOUN} owners={OWNERS} phone={phone} doneStage="encerrado" />}
          {current === '/analytics' && (
            <div className="k-grid2 k-even">
              <Panel title="Contratos por tipo e risco"><Heat rows={RISK_HEAT} cols={RISK_COLS} /></Panel>
              <Panel title="Valor por tipo"><HBars rows={BY_KIND.map((b) => ({ ...b, note: `${num((b.value / BY_KIND.reduce((a, x) => a + x.value, 0)) * 100)}% do total` }))} format={(n) => brl(n, true)} /></Panel>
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
.lg-duties li:last-child { border: 0; } .lg-duties small { display: block; opacity: .65; } .lg-duties time { font-weight: 600; white-space: nowrap; }
@media (max-width: 900px) { .lg-stage { grid-template-columns: 1fr; } }
@media (max-width: 767px) { .lg-kind, .lg-rl { font-size: 20px; } }
`;
