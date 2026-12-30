import { t } from '../i18n';
import { localizedList } from '../flutics-ui';
import { useMemo, useState } from 'react';
import { Button, Col, Row, Segmented, Select, Switch, theme } from 'antd';
import { ArrowDownOutlined, CheckCircleOutlined, CheckOutlined, LinkOutlined, LockOutlined, MailOutlined, ShopOutlined } from '@ant-design/icons';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { EmptyState, Meter, PageHeader, Panel, Pill, Sku, StatGrid, StatTile, queryFallback, tabular, toneColors } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { ALERT_EVENT_KIND, ALERT_SEVERITY, formatQty, relativeTime } from '../utils/labels';
import { stockReceiptMoveSearch } from '../utils/stockReceiptNav';

type AlertRow = {
  id: string;
  item_id: string;
  sku: string;
  item_name: string;
  severity: string;
  status: string;
  available_now: number;
  min_qty: number;
  shortage_qty: number | null;
  trigger_count: number;
  last_triggered_at: string | null;
  draft_number: string | null;
  draft_line_id: string | null;
};

type Settings = { auto_draft_on_alert?: boolean; draft_approval_required?: boolean; alert_email_enabled?: boolean };

const STATUSES = localizedList([
  { key: 'open', label: 'Open' },
  { key: 'acknowledged', label: 'Recognized' },
  { key: 'resolved', label: 'Resolved' },
]);

export function AlertsPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState('open');
  const [sort, setSort] = useState('severity');
  const list = useQuery<AlertRow>('alerts_list', { sort });
  const drafts = useQuery<{ id: string; number: string }>('drafts_list', { status: 'all' });
  const events = useQuery<Record<string, unknown>>('alert_events_recent', { limit: 15 });
  const settings = useQuery<Settings>('get_settings');
  const { run, busy } = useRun();
  const s = settings.rows[0];

  const counts = useMemo(() => {
    const c: Record<string, number> = { open: 0, acknowledged: 0, resolved: 0 };
    for (const a of list.rows) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [list.rows]);
  // alerts_list orders recent/triggers ascending; the UI wants newest / most triggered first.
  const time = (a: AlertRow) => (a.last_triggered_at ? Date.parse(a.last_triggered_at) : 0);
  const rows = list.rows
    .filter((a) => a.status === status)
    .sort((a, b) => (sort === 'recent' ? time(b) - time(a) : sort === 'triggers' ? b.trigger_count - a.trigger_count || time(b) - time(a) : 0));
  const live = list.rows.filter((a) => a.status !== 'resolved');
  const draftId = (n: string | null) => drafts.rows.find((d) => d.number === n)?.id;

  const fallback = queryFallback(list, t('Stock Alerts'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader eyebrow={t('Purchasing')} title={t('Stock Alerts')} subtitle={t('An alert per item when availability drops below the minimum or there is a lack of material for orders.')} />

      <StatGrid min={mobile ? 100 : 200}>
        <StatTile label={t('Open')} value={counts.open} tone={counts.open ? 'danger' : undefined} hint={t('awaiting action')} />
        <StatTile label={t('Short for orders')} value={live.filter((a) => a.severity === 'shortage').length} tone={live.some((a) => a.severity === 'shortage') ? 'danger' : undefined} hint={t('orders without material')} />
        <StatTile label={t('No draft')} value={live.filter((a) => !a.draft_number).length} tone={live.some((a) => !a.draft_number) ? 'warning' : undefined} hint={t('define a supplier')} />
        {!mobile && <StatTile label={t('Recognized')} value={counts.acknowledged} hint={t('in follow-up')} />}
      </StatGrid>

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={16}>
          <Panel padded={false}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: 14, borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
              <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
                <Segmented
                  value={status}
                  onChange={(v) => setStatus(String(v))}
                  options={STATUSES.map((st) => ({ value: st.key, label: `${st.label} · ${counts[st.key] ?? 0}` }))}
                />
              </div>
              <Select
                value={sort}
                onChange={setSort}
                style={{ width: mobile ? '100%' : 190 }}
                options={[
                  { value: 'severity', label: t('Most severe first') },
                  { value: 'recent', label: t('Most recent') },
                  { value: 'triggers', label: t('More shots') },
                ]}
              />
            </div>
            {rows.length === 0 ? (
              <EmptyState
                icon={<CheckCircleOutlined />}
                title={status === 'open' ? t('No open alerts') : status === 'acknowledged' ? t('No alerts recognized') : t('No alerts resolved')}
                description={status === 'open' ? t('Everything up to date: no items below the minimum now.') : t('Alerts appear here as status changes.')}
              />
            ) : (
              rows.map((a, i) => {
                const sev = ALERT_SEVERITY[a.severity] ?? { label: a.severity, tone: 'warning' as const };
                const c = toneColors(token, sev.tone);
                const did = draftId(a.draft_number);
                return (
                  <div key={a.id} style={{ display: 'flex', gap: 14, padding: '16px 18px', borderTop: i ? `1px solid ${token.colorBorderSecondary}` : undefined, flexWrap: mobile ? 'wrap' : 'nowrap', alignItems: 'center' }}>
                    <span style={{ alignSelf: 'stretch', width: 3, borderRadius: 3, background: c.solid, flexShrink: 0 }} />
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Pill tone={sev.tone}>{sev.label}</Pill>
                        <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
                          {a.trigger_count}× · {relativeTime(a.last_triggered_at)}
                        </span>
                      </div>
                      <Link to={`/item/${a.item_id}`} style={{ display: 'block', marginTop: 6, color: token.colorText, fontWeight: 600 }}>
                        {a.item_name}
                      </Link>
                      <div style={{ marginTop: 3 }}>
                        <Sku>{a.sku}</Sku>
                      </div>
                    </div>
                    <div style={{ flex: mobile ? '1 1 100%' : '0 0 170px', minWidth: 0 }}>
                      <div style={{ ...tabular, fontSize: 13, marginBottom: 6 }}>
                        <b style={{ color: c.fg }}>{formatQty(a.available_now)}</b>
                        <span style={{ color: token.colorTextTertiary }}> {t('of min. {{qty}}', { qty: formatQty(a.min_qty) })}</span>
                      </div>
                      <Meter value={Number(a.available_now)} min={Number(a.min_qty)} tone={sev.tone} />
                      {Number(a.shortage_qty) > 0 && <div style={{ ...tabular, fontSize: 12, color: c.fg, marginTop: 6 }}>{t('missing {{qty}} for orders', { qty: formatQty(a.shortage_qty) })}</div>}
                    </div>
                    <div style={{ flex: mobile ? '1 1 100%' : '0 0 auto', display: 'flex', gap: 8, alignItems: 'center', justifyContent: mobile ? 'space-between' : 'flex-end', minWidth: mobile ? 0 : 230, flexWrap: 'wrap' }}>
                      {a.status !== 'resolved' && (
                        <Button size="small" icon={<ArrowDownOutlined />} onClick={() => navigateApp('/movimentar', stockReceiptMoveSearch(a.item_id))}>
                          {t('Restock')}
                        </Button>
                      )}
                      {a.draft_number ? (
                        <Link to={did ? `/minutas/${did}` : '/minutas'} style={{ fontSize: 13, fontWeight: 500, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          <LinkOutlined /> {a.draft_number}
                        </Link>
                      ) : (
                        <Button size="small" icon={<ShopOutlined />} onClick={() => navigateApp(`/item/${a.item_id}`)}>
                          {t('Define supplier')}
                        </Button>
                      )}
                      {a.status === 'open' && (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<CheckOutlined />}
                          loading={busy === `ack:${a.id}`}
                          onClick={() => run('acknowledge_alert', { alert_id: a.id }, { success: t('Alert acknowledged'), refetch: [list, events], key: `ack:${a.id}` })}
                        >
                          {t('Acknowledge')}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </Panel>
        </Col>

        <Col xs={24} xl={8}>
          <Panel title={t('Rules')} style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 550 }}>{t('Create automatic draft')}</div>
                  <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{t('Adds the item to the preferred supplier\'s draft.')}</div>
                </div>
                <Switch
                  checked={Boolean(s?.auto_draft_on_alert ?? true)}
                  loading={busy === 'save_settings'}
                  disabled={!s}
                  aria-label={t('Create automatic draft')}
                  onChange={(v) => run('save_settings', { singleton: 'main', auto_draft_on_alert: v }, { success: v ? t('Automatic drafts enabled') : t('Automatic drafts disabled'), refetch: [settings] })}
                />
              </div>
              {[
                { icon: <LockOutlined />, title: t('Approval of the draft'), on: s?.draft_approval_required ?? true, text: t('Drafts require approval before submission.') },
                { icon: <MailOutlined />, title: t('Email for purchases'), on: s?.alert_email_enabled ?? true, text: t('New alerts and escalations notify the purchasing group.') },
              ].map((r) => (
                <div key={r.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 550 }}>{r.title}</div>
                    <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{r.text}</div>
                  </div>
                  <Pill tone={r.on ? 'success' : 'neutral'}>{r.on ? t('On') : t('Off')}</Pill>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title={t('Recent history')}>
            {events.rows.length === 0 ? (
              <div style={{ color: token.colorTextTertiary, fontSize: 13 }}>{t('No recent events.')}</div>
            ) : (
              <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {events.rows.map((e, i) => {
                  const k = ALERT_EVENT_KIND[String(e.kind)] ?? { label: String(e.kind), tone: 'neutral' as const };
                  const c = toneColors(token, k.tone);
                  return (
                    <li key={String(e.id)} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: i === events.rows.length - 1 ? 0 : 16 }}>
                      {i < events.rows.length - 1 && <span style={{ position: 'absolute', left: 4, top: 14, bottom: 0, width: 1, background: token.colorBorderSecondary }} />}
                      <span style={{ width: 9, height: 9, borderRadius: 99, background: c.solid, marginTop: 6, flexShrink: 0, boxShadow: `0 0 0 3px ${c.bg}` }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 550, fontSize: 13.5 }}>{k.label}</div>
                        <div style={{ fontSize: 12, color: token.colorTextTertiary, display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                          <Sku>{String(e.sku ?? '')}</Sku> {relativeTime(e.at)}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </Col>
      </Row>
    </>
  );
}
