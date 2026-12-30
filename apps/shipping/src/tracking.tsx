import { Button, Empty, Input, Select, Timeline } from 'antd';
import { t } from './i18n';
import { CarOutlined, CheckOutlined, EnvironmentOutlined, WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import dayjs from 'dayjs';
import { run } from './kit/backend';
import { Panel, type Item } from './kit/workspace';
import { OWN_FLEET, type CarrierRow, type DeliveryRow, type ShipmentRow, type TrackingRow } from './model';

export type Status = 'out_for_delivery' | 'delivered' | 'exception';
const REASONS = ['Recipient absent', 'Address not found', 'Refused on delivery', 'Cargo damage'];
export const isOwnFleet = (i: Item) => !!i.tags?.some((tag) => tag === OWN_FLEET || tag === t(OWN_FLEET));

/** One report_tracking_v1 call: the action moves the shipment, so the caller only reloads. */
export const reportTracking = (shipment: string, status: Status, description: string) =>
  run('report_tracking_v1', { shipment_id: shipment, source: 'own_fleet', status, external_id: crypto.randomUUID(), occurred_at: new Date().toISOString(), description });

export function TrackingTimeline({ item }: { item: Item }) {
  const { rows } = useQuery<TrackingRow>('tracking_list', { shipment_id: item.id });
  if (!rows.length) return null;
  return (
    <>
      <h4>{t('Own-fleet tracking')}</h4>
      <Timeline items={rows.map((e) => ({ children: <><b>{e.description ?? e.status}</b><div className="k-muted">{dayjs(e.occurred_at).format('DD/MM HH:mm')}{e.location ? ` · ${e.location}` : ''}</div></> }))} />
    </>
  );
}

function Run({ d, reload }: { d: DeliveryRow; reload: () => unknown }) {
  const last = useQuery<TrackingRow>('tracking_list', { shipment_id: d.id }).rows[0];
  const go = async (status: Status, text: string) => { if (await reportTracking(d.id, status, text)) await reload(); };
  const out = d.stage === 'transito' && last?.status === 'out_for_delivery';
  return (
    <li aria-label={d.title}>
      <div><b>{d.title}</b><small><EnvironmentOutlined /> {[d.destination_city, d.destination_uf].filter(Boolean).join(', ')} · {d.volumes} vol.</small></div>
      <p>{last ? `${last.description ?? last.status} · ${dayjs(last.occurred_at).format('HH:mm')}` : t('Waiting to leave')}</p>
      <div className="sh-acts">
        {out
          ? <Button type="primary" size="large" icon={<CheckOutlined />} onClick={() => go('delivered', t('Delivered to recipient'))}>{t('Confirm delivery')}</Button>
          : <Button type="primary" size="large" icon={<CarOutlined />} onClick={() => go('out_for_delivery', t('Driver left for delivery'))}>{t('Out for delivery')}</Button>}
        <Select<string> size="large" value={null as unknown as string} placeholder={<><WarningOutlined /> {t('Not delivered')}</>} aria-label={t('Report an issue with {{title}}', { title: d.title })}
          options={REASONS.map((r) => ({ value: r, label: t(r) }))} onChange={(r) => go('exception', r)} />
      </div>
    </li>
  );
}

/** Driver view: the own-fleet deliveries assigned to the current user, one tap per state change. */
export function Deliveries({ rows, reload }: { rows: DeliveryRow[]; reload: () => unknown }) {
  return (
    <div className="k-pers">
      <Panel title={`${t('My deliveries')} (${t('{{n}} pending', { n: rows.length })})`}>
        {rows.length ? <ul className="sh-run">{rows.map((d) => <Run key={d.id} d={d} reload={reload} />)}</ul> : <Empty description={t('No deliveries assigned to you')} />}
      </Panel>
    </div>
  );
}

/** External carriers are only recorded: which carrier and its tracking number, no polling. */
export function CarrierFields({ row, refetch }: { row: ShipmentRow | undefined; refetch: () => unknown }) {
  const carriers = useQuery<CarrierRow>('carriers_list', {}).rows;
  if (!row) return null;
  const save = async (args: Record<string, unknown>) => { if (await run('update_shipment', { id: row.id, ...args })) await refetch(); };
  return (
    <>
      <h4>{t('External carrier')}</h4>
      <div className="sh-carrier-form">
        <label>{t('Carrier')}
          <Select<string> value={row.carrier_id ?? undefined} allowClear placeholder={t('Choose the carrier')} aria-label={t('Carrier')}
            options={carriers.map((c) => ({ value: c.id, label: c.name, disabled: c.mode === 'own_fleet' }))} onChange={(v) => save({ carrier_id: v ?? null })} />
        </label>
        <label>{t('Tracking number')}
          <Input key={row.id + (row.tracking_code ?? '')} defaultValue={row.tracking_code ?? ''} maxLength={64} placeholder={t('Provided by the carrier')} aria-label={t('Tracking number')}
            onBlur={(e) => { if (e.target.value !== (row.tracking_code ?? '')) save({ tracking_code: e.target.value || null }); }} />
        </label>
      </div>
    </>
  );
}
