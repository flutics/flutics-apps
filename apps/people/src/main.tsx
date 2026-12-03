import { useMemo } from 'react';
import { App, ConfigProvider, theme } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { BarChartOutlined, DashboardOutlined, IdcardOutlined, SlidersOutlined, UserAddOutlined } from '@ant-design/icons';
import { useAppRoute } from '@flutics/sdk';
import { AreaChart, Funnel, HBars, Metric, num } from './kit/charts';
import { kitCss } from './kit/css';
import { Collection, Panel, Personalize, Shell, useCollection, useConfig, usePhone, type Noun } from './kit/workspace';
import { DEFAULT_CONFIG, FUNNEL, HEADCOUNT, KPIS, MONTHS, OWNERS, PEOPLE, PEOPLE_STAGES, TENURE, TURNOVER, candidates, people } from './data';
import { Coverage } from './Hero';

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
  const { config, update, reset } = useConfig('people', DEFAULT_CONFIG);
  const hiring = useCollection(useMemo(candidates, []));
  const staff = useCollection(useMemo(people, []));
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';
  const show = (k: string) => config.widgets[k] !== false;
  const counts = useMemo(() => hiring.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.stage]: (a[i.stage] ?? 0) + 1 }), {}), [hiring.items]);
  const away = staff.items.filter((i) => i.stage === 'ferias' || i.stage === 'afastado');
  const peopleConfig = useMemo(() => ({ ...config, stages: PEOPLE_STAGES, fields: [] }), [config]);

  return (
    <ConfigProvider locale={ptBR}>
      <App>
        <style>{kitCss(token, LOOK)}{css}</style>
        <Shell title="RH" tabs={TABS} current={current} phone={phone}>
          {current === '/overview' && (
            <>
              {show('coverage') && (
                <section className="k-hero">
                  <div className="k-hero-head">
                    <div><h2>Cobertura da equipe nas próximas semanas</h2><p>Quanto mais forte a cor, mais gente fora. Uma exclamação marca semanas com 25% ou mais da equipe ausente.</p></div>
                    <span className="k-live">{away.length} pessoas fora agora</span>
                  </div>
                  <Coverage />
                </section>
              )}
              {show('kpis') && (
                <div className="k-kpis">
                  <Metric label="Colaboradores" value={KPIS.headcount.value} delta={KPIS.headcount.delta} spark={KPIS.headcount.spark} />
                  <Metric label="Vagas abertas" value={KPIS.open.value} spark={KPIS.open.spark} />
                  <Metric label="Dias para contratar" value={KPIS.hire.value} delta={KPIS.hire.delta} goodWhenUp={false} spark={KPIS.hire.spark} />
                  <Metric label="Rotatividade em 12 meses" value={KPIS.turnover.value} format={(n) => `${num(n, 1)}%`} delta={KPIS.turnover.delta} goodWhenUp={false} spark={KPIS.turnover.spark} />
                </div>
              )}
              {(show('headcount') || show('funnel')) && (
                <div className="k-grid2">
                  {show('headcount') && <Panel title="Evolução do quadro"><AreaChart label="Colaboradores por mês" labels={MONTHS} height={240} series={[{ name: 'Colaboradores', color: LOOK.accent, data: HEADCOUNT }]} /></Panel>}
                  {show('funnel') && <Panel title="Funil de seleção"><Funnel steps={FUNNEL} /></Panel>}
                </div>
              )}
              {show('away') && (
                <Panel title="Quem está fora">
                  <ul className="hr-away">
                    {away.map((a) => <li key={a.id}><span><b>{a.title}</b><small>{a.sub}</small></span><em>{a.stage === 'ferias' ? 'De férias' : 'Afastado'}</em></li>)}
                  </ul>
                </Panel>
              )}
            </>
          )}
          {current === '/hiring' && <Collection store={hiring} config={config} noun={NOUN} owners={OWNERS} phone={phone} doneStage="contratado" />}
          {current === '/people' && <Collection store={staff} config={peopleConfig} noun={PEOPLE_NOUN} owners={OWNERS} phone={phone} initialView="list" />}
          {current === '/analytics' && (
            <>
              <div className="k-grid2 k-even">
                <Panel title="Rotatividade por departamento (12 meses)"><HBars rows={TURNOVER} format={(n) => `${num(n, 1)}%`} /></Panel>
                <Panel title="Tempo de casa"><HBars rows={TENURE.map((t) => ({ ...t, note: `${Math.round((t.value / PEOPLE.length) * 4)}%` }))} /></Panel>
              </div>
              <Panel title="Do currículo à contratação"><Funnel steps={FUNNEL} /></Panel>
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
