import { useState, type CSSProperties } from 'react';
import { t } from './i18n';
import { Alert, Button, Drawer, Segmented, Skeleton } from 'antd';
import { useQuery } from '@flutics/sdk';
import { useRules } from './ruleset';
import { alertText, defaultSelection, describe, stateText, toOverview, updatedText, worstFirst, type HealthRow, type Overview as Data, type Slug, type Subsystem } from './data';
import { appHref, subsystemToAppSlug } from './appLink';
import { Orbit } from './Orbit';
import { GettingStarted } from './GettingStarted';
import { StatusText } from './status';

function Detail({ item }: { item: Subsystem }) {
  return (
    <div className="cc-detail" style={{ '--cc-id': item.color } as CSSProperties}>
      <header>
        <span className="cc-identity" aria-hidden="true" />
        <div>
          <h2>{item.label}</h2>
          <p>{updatedText(item)}</p>
        </div>
        <strong>{item.score ?? '—'}</strong>
      </header>
      {item.counts === null ? (
        <p className="cc-note">
          {item.locked
            ? t('You are not in a group that can read {{app}}. Ask an administrator for access.', { app: item.app })
            : t('This area did not respond.')}
        </p>
      ) : (
        <>
          <div className="cc-detailstate">
            <StatusText status={item.status} />
            <span>{alertText(item.alerts)}</span>
          </div>
          <dl className="cc-counts">
            <div><dt>{t('Open')}</dt><dd>{item.counts.active}</dd></div>
            <div className={item.counts.overdue ? 'cc-hot' : undefined}><dt>{t('Critical or overdue')}</dt><dd>{item.counts.overdue}</dd></div>
            <div className={item.counts.dueSoon ? 'cc-soon' : undefined}><dt>{t('Needs attention')}</dt><dd>{item.counts.dueSoon}</dd></div>
          </dl>
          <Button
            type="primary"
            href={appHref(subsystemToAppSlug(item.slug))}
            target="_blank"
            rel="noopener noreferrer"
            style={{ marginTop: 16 }}
          >
            {t('Open {{app}}', { app: item.app })}
          </Button>
        </>
      )}
    </div>
  );
}

function Cards({ data }: { data: Data }) {
  const [order, setOrder] = useState<'severity' | 'flow'>('severity');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Slug>(() => defaultSelection(data.subsystems));
  const { summary } = data;
  const items = order === 'severity' ? worstFirst(data.subsystems) : data.subsystems;
  const item = data.subsystems.find((s) => s.slug === selected)!;

  return (
    <div>
      <section className="cc-summary" aria-label={t('Company health')}>
        <strong>{summary.index ?? '—'}</strong>
        <div>
          <StatusText status={summary.band} />
          <span>
            {t('Company health, {{known}} of {{total}} areas', { known: summary.known, total: summary.total })}
            {summary.partial ? ` ${t('(partial)')}` : ''}
          </span>
        </div>
        <div className="cc-summarycrit">
          <b>{summary.critical}</b>
          <span>{t('critical')}</span>
        </div>
      </section>
      <Segmented
        block
        value={order}
        onChange={setOrder}
        options={[{ label: t('Severity'), value: 'severity' }, { label: t('Flow'), value: 'flow' }]}
      />
      <ul className="cc-cards">
        {items.map((s) => (
          <li key={s.slug}>
            <button
              type="button"
              className={s.score === null ? 'cc-card cc-off' : 'cc-card'}
              style={{ '--cc-id': s.color } as CSSProperties}
              aria-label={describe(s)}
              onClick={() => { setSelected(s.slug); setOpen(true); }}
            >
              <span className="cc-cardname">{s.label}</span>
              <span className="cc-cardscore">{s.score ?? '—'}</span>
              {s.score === null ? <span className="cc-status">{stateText(s)}</span> : <StatusText status={s.status} />}
              {s.alerts > 0 && <span className="cc-cardalerts">{alertText(s.alerts)}</span>}
              {s.score !== null && <span className="cc-cardtime">{updatedText(s)}</span>}
            </button>
          </li>
        ))}
      </ul>
      <Drawer rootClassName="cc-sheet" placement="bottom" height="90%" open={open} onClose={() => setOpen(false)} title={t('Details')}>
        <Detail item={item} />
      </Drawer>
    </div>
  );
}

function Stage({ data }: { data: Data }) {
  const [selected, setSelected] = useState<Slug>(() => defaultSelection(data.subsystems));
  return (
    <div className="cc-split">
      <Orbit data={data} selected={selected} onSelect={setSelected} />
      <aside className="cc-panel" aria-live="polite">
        <Detail item={data.subsystems.find((s) => s.slug === selected)!} />
      </aside>
    </div>
  );
}

export function Overview({ phone }: { phone: boolean }) {
  const { data, rows, loading, error, refetch } = useQuery<HealthRow>('area_health');
  const rules = useRules().rows;
  const retry = <Button size="small" onClick={() => void refetch()} loading={loading}>{t('Retry')}</Button>;
  if (!data) {
    return error
      ? <Alert type="error" showIcon message={t('Could not read the areas.')} description={error.message} action={retry} />
      : <Skeleton active paragraph={{ rows: 8 }} />;
  }
  const overview = toOverview(rows, Date.now(), rules);
  const locked = overview.subsystems.every((s) => s.locked);
  return (
    <div className="cc-stack">
      {error && <Alert type="warning" showIcon message={t('Showing the last reading; the refresh failed.')} action={retry} />}
      {locked && <Alert type="info" showIcon message={t('You are not yet in the groups that can read the areas. An administrator adds members in Groups.')} />}
      <GettingStarted />
      {phone ? <Cards data={overview} /> : <Stage data={overview} />}
      <Button className="cc-refresh" onClick={() => void refetch()} loading={loading}>{t('Refresh')}</Button>
    </div>
  );
}
