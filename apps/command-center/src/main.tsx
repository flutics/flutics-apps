import './i18n';
import { t } from './i18n';
import { useEffect, useMemo, useState } from 'react';
import { ConfigProvider, theme } from 'antd';
import { AlertOutlined, ApartmentOutlined, BarChartOutlined, DashboardOutlined, NodeIndexOutlined, SlidersOutlined } from '@ant-design/icons';
import { Link, useAppRoute, useLocale } from '@flutics/sdk';
import { AppSwitcherPopover } from './flutics-ui';
import { Alerts, Analytics } from './Insights';
import { Rules } from './Rules';
import { Orders } from './Orders';
import { Stations } from './Stations';
import { Overview } from './Overview';
import { css } from './styles';
import { flowCss } from './flow-styles';
import { antdLocale, validateMessages } from './flutics-ui';

const TABS = [
  { path: '/overview', labelKey: 'Overview', shortKey: 'Overview', icon: <DashboardOutlined /> },
  { path: '/stations', labelKey: 'Stations', shortKey: 'Stations', icon: <ApartmentOutlined /> },
  { path: '/orders', labelKey: 'Orders', shortKey: 'Orders', icon: <NodeIndexOutlined /> },
  { path: '/alerts', labelKey: 'Alerts', shortKey: 'Alerts', icon: <AlertOutlined /> },
  { path: '/analytics', labelKey: 'Analytics', shortKey: 'Analytics', icon: <BarChartOutlined /> },
  { path: '/rules', labelKey: 'Rules & policies', shortKey: 'Rules', icon: <SlidersOutlined /> },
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
  const locale = useLocale();
  const { path } = useAppRoute();
  const phone = usePhone();
  const tabs = useMemo(() => TABS.map((tab) => ({ ...tab, label: t(tab.labelKey), short: t(tab.shortKey) })), [locale]);
  const current = TABS.find((tab) => path === tab.path || path.startsWith(`${tab.path}/`))?.path ?? '/overview';

  const nav = (
    <nav className={phone ? 'cc-tabbar' : 'cc-tabs'} aria-label={t('Sections')}>
      {tabs.map((tab) => (
        <Link key={tab.path} to={tab.path} className={tab.path === current ? 'cc-tab cc-on' : 'cc-tab'}>
          <span aria-current={tab.path === current ? 'page' : undefined}>
            {phone && <span className="cc-tabicon" aria-hidden="true">{tab.icon}</span>}
            <span>{phone ? tab.short : tab.label}</span>
          </span>
        </Link>
      ))}
    </nav>
  );

  return (
    <ConfigProvider key={locale} locale={antdLocale(locale)} form={{ validateMessages: validateMessages(locale) }}>
      <style>{css(token)}{flowCss(token)}</style>
      <div className="cc-root">
        <header className="cc-header">
          <div className="cc-title">
            <AppSwitcherPopover>
              <h1 style={{ margin: 0, cursor: 'pointer' }}>{t('Command Center')}</h1>
            </AppSwitcherPopover>
          </div>
          {!phone && nav}
        </header>
        <main className="cc-main">
          {current === '/overview' && <Overview phone={phone} />}
          {current === '/stations' && <Stations />}
          {current === '/orders' && <Orders />}
          {current === '/alerts' && <Alerts />}
          {current === '/analytics' && <Analytics />}
          {current === '/rules' && <Rules />}
        </main>
        {phone && nav}
      </div>
    </ConfigProvider>
  );
}
