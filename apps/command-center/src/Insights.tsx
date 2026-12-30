import { useMemo } from 'react';
import { t } from './i18n';
import { Alert, Button, Skeleton, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { alertRows, stateText, toOverview, updatedText, type AlertRow, type HealthRow, type Status, type Subsystem } from './data';
import { STAGES } from './flow-data';
import { brl } from './format';
import { toOrder, type PipelineRow } from './pipeline';
import { useRules } from './ruleset';
import { appHref, subsystemToAppSlug } from './appLink';
import { StatusGlyph, StatusText } from './status';

function useAreas() {
  const q = useQuery<HealthRow>('area_health');
  const rules = useRules().rows;
  const overview = useMemo(() => toOverview(q.rows, Date.now(), rules), [q.rows, rules]);
  return { q, overview };
}

function Loading({ q, children }: { q: { data: unknown; error: { message: string } | null; refetch: () => unknown }; children: React.ReactNode }) {
  if (q.data) return <>{children}</>;
  return q.error
    ? <Alert type="error" showIcon message={t('Could not read the areas.')} description={q.error.message} action={<Button size="small" onClick={() => void q.refetch()}>{t('Retry')}</Button>} />
    : <Skeleton active paragraph={{ rows: 6 }} />;
}

export function Alerts() {
  const { q, overview } = useAreas();
  const rows = alertRows(overview.subsystems);
  return (
    <Loading q={q}>
      <section className="cc-frame" aria-label={t('Alerts')}>
        <div className="cc-fhead"><h2>{t('Alerts')}</h2><span className="cc-note">{rows.length ? t('{{n}} open', { n: rows.length }) : t('No open alerts')}</span></div>
        <div className="cc-tablescroll cc-tablescroll--alerts" tabIndex={0} aria-label={t('Alerts table; swipe horizontally to see every column')}>
          <Table<AlertRow> size="middle" pagination={false} rowKey="key" dataSource={rows} locale={{ emptyText: overview.summary.known > 0 ? t('All clear in the {{n}} areas read.', { n: overview.summary.known }) : t('No areas read.') }}
            columns={[
              { title: t('Severity'), dataIndex: 'status', render: (s: Status) => <StatusText status={s} /> },
              { title: t('Alert'), dataIndex: 'text' },
              { title: t('Subsystem'), dataIndex: 'area' },
              { title: t('Updated'), dataIndex: 'since', render: (v: string) => <span className="cc-note">{v}</span> },
              {
                title: '',
                key: 'open',
                width: 72,
                render: (_, r) => (
                  <a href={appHref(subsystemToAppSlug(r.slug))} target="_blank" rel="noopener noreferrer" aria-label={t('Open {{area}}: {{text}}', { area: r.area, text: r.text })}>{t('Open')}</a>
                ),
              },
            ]} />
        </div>
      </section>
    </Loading>
  );
}

export function Analytics() {
  const { q, overview } = useAreas();
  const pipeline = useQuery<PipelineRow>('order_pipeline', { limit: 200 });
  const orders = useMemo(() => pipeline.rows.map((r) => toOrder(r)), [pipeline.rows]);
  const open = orders.filter((o) => o.stage !== 'closed').length;
  const pipelineOk = !!pipeline.data;
  const { summary, subsystems } = overview;
  return (
    <Loading q={q}>
      <div className="cc-stack">
        <section className="cc-kpis" aria-label={t('KPIs')}>
          <div><b>{summary.index ?? '–'}</b><span>{t('health index ({{known}} of {{total}} areas read)', { known: summary.known, total: summary.total })}</span></div>
          <div><b>{summary.alerts}</b><span>{t('open alerts')}</span></div>
          <div className={summary.critical ? 'cc-bad' : ''}><b>{summary.critical}</b><span>{t('critical areas')}</span></div>
          <div><b>{pipelineOk ? open : '–'}</b><span>{pipeline.error ? t('orders (failed to load)') : t('orders in progress')}</span></div>
        </section>
        <div className="cc-grid">
          <section className="cc-frame" aria-label={t('Distribution')}>
            <h2>{t('Distribution by area')}</h2>
            <Table<Subsystem> size="small" pagination={false} rowKey="slug" dataSource={subsystems} scroll={{ x: 360 }}
              columns={[
                { title: t('Area'), dataIndex: 'label' },
                { title: t('Open'), align: 'right', render: (_, s) => s.counts?.active ?? '–' },
                { title: t('Critical'), align: 'right', render: (_, s) => s.counts?.overdue ?? '–' },
                { title: t('Warning'), align: 'right', render: (_, s) => s.counts?.dueSoon ?? '–' },
              ]} />
          </section>
          <section className="cc-frame" aria-label={t('Order flow')}>
            <h2>{t('Order flow')}</h2>{orders.length >= 200 && <span className="cc-note">{t('Showing the first 200 orders.')}</span>}
            <Table size="small" pagination={false} rowKey="key" scroll={{ x: 360 }} loading={pipeline.loading && !pipelineOk} locale={{ emptyText: pipeline.error ? t('Could not read the orders.') : t('No orders or no access to Sales.') }}
              dataSource={STAGES.map((s) => { const list = orders.filter((o) => o.stage === s.key); return { key: s.key, label: s.label, n: list.length, v: list.reduce((a, o) => a + o.value, 0) }; })}
              columns={[
                { title: t('Stage'), dataIndex: 'label' },
                { title: t('Orders'), dataIndex: 'n', align: 'right' },
                { title: t('Value'), dataIndex: 'v', align: 'right', render: (v: number) => brl(v) },
              ]} />
          </section>
          <section className="cc-frame" aria-label={t('Data coverage')}>
            <h2>{t('Data coverage')}</h2>
            <Table<Subsystem> size="small" pagination={false} rowKey="slug" dataSource={subsystems} scroll={{ x: 360 }}
              columns={[
                { title: t('Source'), dataIndex: 'app' },
                { title: t('Last read'), render: (_, s) => <span className="cc-note">{updatedText(s)}</span> },
                { title: t('State'), render: (_, s) => <span className="cc-status"><StatusGlyph status={s.status} />{stateText(s)}</span> },
              ]} />
          </section>
        </div>
      </div>
    </Loading>
  );
}
