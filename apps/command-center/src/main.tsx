import { useEffect, useState } from 'react';
import { ConfigProvider, theme } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { AlertOutlined, BarChartOutlined, DashboardOutlined, DeploymentUnitOutlined, NodeIndexOutlined, SlidersOutlined } from '@ant-design/icons';
import { Link, useAppRoute } from '@flutics/sdk';
import { getOverview } from './data';
import { Alerts, Analytics, Rules } from './frames';
import { Automations } from './Automations';
import { Orders } from './Orders';
import { Overview } from './Overview';
import { css } from './styles';
import { flowCss } from './flow-styles';

const TABS = [
  { path: '/overview', label: 'Visão geral', short: 'Visão geral', icon: <DashboardOutlined /> },
  { path: '/orders', label: 'Pedidos', short: 'Pedidos', icon: <NodeIndexOutlined /> },
  { path: '/alerts', label: 'Alertas', short: 'Alertas', icon: <AlertOutlined /> },
  { path: '/analytics', label: 'Análises', short: 'Análises', icon: <BarChartOutlined /> },
  { path: '/automations', label: 'Automações', short: 'Automações', icon: <DeploymentUnitOutlined /> },
  { path: '/rules', label: 'Regras e políticas', short: 'Regras', icon: <SlidersOutlined /> },
];

function usePhone() {
  const query = '(max-width: 767px)';
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const sync = () => setPhone(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return phone;
}

export default function CommandCenterApp() {
  const { token } = theme.useToken();
  const { path } = useAppRoute();
  const phone = usePhone();
  const { summary, demo } = getOverview();
  const current = TABS.find((t) => path === t.path || path.startsWith(`${t.path}/`))?.path ?? '/overview';

  const nav = (
    <nav className={phone ? 'cc-tabbar' : 'cc-tabs'} aria-label="Seções">
      {TABS.map((t) => (
        <Link key={t.path} to={t.path} className={t.path === current ? 'cc-tab cc-on' : 'cc-tab'}>
          <span aria-current={t.path === current ? 'page' : undefined}>
            {phone && <span className="cc-tabicon" aria-hidden="true">{t.icon}</span>}
            <span>{phone ? t.short : t.label}</span>
            {t.path === '/alerts' && summary.alerts > 0 && (
              <span className="cc-count" aria-label={`${summary.alerts} abertos`}>{summary.alerts}</span>
            )}
          </span>
        </Link>
      ))}
    </nav>
  );

  return (
    <ConfigProvider locale={ptBR}>
      <style>{css(token)}{flowCss(token)}</style>
      <div className="cc-root">
        <header className="cc-header">
          <div className="cc-title">
            <h1>Centro de comando</h1>
            {demo && <span className="cc-demo">Dados de demonstração</span>}
          </div>
          {!phone && nav}
        </header>
        <main className="cc-main">
          {current === '/overview' && <Overview phone={phone} />}
          {current === '/orders' && <Orders />}
          {current === '/alerts' && <Alerts />}
          {current === '/analytics' && <Analytics />}
          {current === '/automations' && <Automations />}
          {current === '/rules' && <Rules />}
        </main>
        {phone && nav}
      </div>
    </ConfigProvider>
  );
}
