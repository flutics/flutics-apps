import { useMemo } from 'react';
import { App, Button, ConfigProvider, theme } from 'antd';
import { BarChartOutlined, DashboardOutlined, IdcardOutlined, SlidersOutlined, UserAddOutlined } from '@ant-design/icons';
import { useAppRoute, useQuery } from '@flutics/sdk';
import { AreaChart, Funnel, HBars, Metric, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, monthShort, usePhone, type Noun } from './kit/workspace';
import { seedDemo, useBoard, useConfig } from './kit/backend';
import { candidateApi, exitsByDept, funnel, headcountByMonth, personApi, PEOPLE_STAGES, tenure, toCoverage, type CoverageRow, type PersonRow, type StageSummaryRow } from './model';
import { Coverage } from './Hero';
import { ptBR } from './kit/locale';

const NOUN: Noun = { one: 'candidato', many: 'candidatos', add: 'Novo candidato', amount: 'Pretensão salarial' };
const PEOPLE_NOUN: Noun = { one: 'pessoa', many: 'pessoas', add: 'Nova pessoa' };
const WIDGETS = [
  { key: 'coverage', label: 'Cobertura da equipe', hint: 'Ausências por departamento e semana' },
  { key: 'kpis', label: 'Indicadores', hint: 'Equipe, vagas, contratação e rotatividade' },
  { key: 'headcount', label: 'Evolução do quadro', hint: 'Últimos 12 meses' },
  { key: 'funnel', label: 'Funil de seleção', hint: 'Da candidatura à contratação' },
  { key: 'away', label: 'Quem está fora', hint: 'Férias e afastamentos atuais' },
];
const LOOK = { accent: '#5B4BDB', accentDark: '#A99BFF', ink: '#14112E', ink2: '#2A2468' };
const TABS = [
  { path: '/overview', label: 'Visão geral', icon: <DashboardOutlined /> },
  { path: '/hiring', label: 'Seleção', icon: <UserAddOutlined /> },
  { path: '/people', label: 'Pessoas', icon: <IdcardOutlined /> },
  { path: '/analytics', label: 'Análises', icon: <BarChartOutlined /> },
  { path: '/customize', label: 'Personalizar', icon: <SlidersOutlined /> },
];

export default function HrApp() {
  const { token } = theme.useToken();
  const { path } = useAppRoute();
  const phone = usePhone();
  const { config, update, reset, refetch: reloadConfig } = useConfig('candidates');
  const hiring = useBoard(candidateApi);
  const staff = useBoard(personApi);
  const coverage = useQuery<CoverageRow>('coverage_forecast', {});
  const summary = useQuery<StageSummaryRow>('stage_summary', {});
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => hiring.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [hiring.items]);
  const away = staff.items.filter((i) => i.stage === 'vacation' || i.stage === 'leave');
  const peopleConfig = useMemo(() => ({ ...config, stages: PEOPLE_STAGES, fields: [] }), [config]);
  const rows = staff.rows as PersonRow[];
  const cov = useMemo(() => toCoverage(rows, coverage.rows), [rows, coverage.rows]);
  const head = useMemo(() => headcountByMonth(rows), [rows]);
  const steps = useMemo(() => funnel(config.stages, summary.rows), [config.stages, summary.rows]);
  const onPayroll = rows.filter((p) => p.status !== 'offboarded').length;
  const reload = () => { reloadConfig(); hiring.refetch(); staff.refetch(); coverage.refetch(); summary.refetch(); };
  const empty = !hiring.loading && !staff.loading && !hiring.rows.length && !rows.length;
  const funnelEl = steps[0]?.value ? <Funnel steps={steps} /> : <p className="k-muted">Sem candidatos em andamento.</p>;

  return (
    <ConfigProvider locale={ptBR}>
      <App>
        <style>{kitCss(token, LOOK)}{css}</style>
        <Shell title="RH" tabs={TABS} current={current} phone={phone}>
          {empty && current === '/overview' && (
            <Panel title="Sem dados ainda"><p className="k-muted">Nenhum candidato ou pessoa cadastrados. <Button size="small" onClick={async () => { await seedDemo(reload); }}>Carregar dados de demonstração</Button></p></Panel>
          )}
          {current === '/overview' && (
            <>
              {show('coverage') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>Cobertura da equipe nas próximas semanas</h2><p>Quanto mais forte a cor, mais gente fora. Uma exclamação marca semanas com 25% ou mais da equipe ausente.</p></div>
                    <span className="k-live">{away.length} pessoas fora agora</span>
                  </div>
                  <Coverage rows={cov} />
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Colaboradores" value={onPayroll} spark={head.values} />
                  <Metric label="Em experiência" value={rows.filter((p) => p.status === 'probation').length} />
                  <Metric label="Candidatos em andamento" value={hiring.items.filter((i) => !config.stages.find((s) => s.key === i.stage)?.done).length} />
                  <Metric label="Pessoas fora agora" value={away.length} />
                </div>
              )}
              {(show('headcount') || show('funnel')) && (
                <div className="k-grid2">
                  {show('headcount') && <Panel title="Evolução do quadro"><AreaChart label="Colaboradores por mês" labels={head.months.map(monthShort)} height={240} series={[{ name: 'Colaboradores', color: LOOK.accent, data: head.values }]} /></Panel>}
                  {show('funnel') && <Panel title="Funil de seleção">{funnelEl}</Panel>}
                </div>
              )}
              {show('away') && (
                <Panel title="Quem está fora">
                  {!away.length && <p className="k-muted">Ninguém fora agora.</p>}
                  <ul className="hr-away">
                    {away.map((a) => <li key={a.id}><span><b>{a.title}</b><small>{a.sub}</small></span><em>{a.stage === 'vacation' ? 'De férias' : 'Afastado'}</em></li>)}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/hiring' && <Collection store={hiring} config={config} noun={NOUN} phone={phone} doneStage="contratado" />}
          {current === '/people' && <Collection store={staff} config={peopleConfig} noun={PEOPLE_NOUN} phone={phone} initialView="list" />}
          {current === '/analytics' && (
            <>
              <div className="k-grid2 k-even">
                <Panel title="Desligamentos por departamento (% de quem já passou pela equipe)"><HBars rows={exitsByDept(rows)} format={(n) => `${num(n, 1)}%`} /></Panel>
                <Panel title="Tempo de casa"><HBars rows={tenure(rows).map((t) => ({ ...t, note: `${Math.round((t.value / Math.max(1, onPayroll)) * 100)}%` }))} /></Panel>
              </div>
              <Panel title="Do currículo à contratação">{funnelEl}</Panel>
            </>
          )}
          {current === '/customize' && <Personalize config={config} update={update} reset={reset} widgets={WIDGETS} counts={counts} noun={NOUN} />}
        </Shell>
      </App>
    </ConfigProvider>
  );
}

const css = `
.hr-insight { margin: 0 0 14px; font-size: 14px; color: rgba(243,245,247,.85); } .hr-insight b { color: #fff; }
.hr-scroll { overflow-x: auto; padding: 22px 0 4px; } .hr-cov { display: grid; gap: 4px; min-width: 640px; align-items: center; }
.hr-r { display: contents; } .hr-d { font-size: 13px; color: rgba(243,245,247,.85); padding-right: 8px; }
.hr-m { font-size: 11px; color: rgba(243,245,247,.55); height: 18px; white-space: nowrap; }
.hr-c { position: relative; height: 30px; border-radius: 6px; background: rgba(255,255,255,.07); display: grid; place-items: center; font-weight: 700; font-size: 13px; color: #fff; animation: hr-pop .5s both; }
@keyframes hr-pop { from { opacity: 0; transform: scale(.6); } }
.hr-c:focus-visible { outline: 2px solid #fff; outline-offset: 1px; }
.hr-hi { box-shadow: inset 0 0 0 1.5px #fff; }
.hr-today { font-weight: 400; background: #fff; color: #14112E; border-radius: 6px; padding: 0 5px; }
.hr-away { list-style: none; margin: 0; padding: 0; } .hr-away li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(128,128,128,.18); }
.hr-away li:last-child { border: 0; } .hr-away small { display: block; opacity: .65; } .hr-away em { font-style: normal; font-weight: 600; white-space: nowrap; }
`;
