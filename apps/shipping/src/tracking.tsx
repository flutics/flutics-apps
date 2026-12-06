import { Button, Empty, Input, Select, Timeline } from 'antd';
import { CarOutlined, CheckOutlined, EnvironmentOutlined, WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import dayjs from 'dayjs';
import { run } from './kit/backend';
import { Panel, type Item } from './kit/workspace';
import { OWN_FLEET, type CarrierRow, type DeliveryRow, type ShipmentRow, type TrackingRow } from './model';

export type Status = 'out_for_delivery' | 'delivered' | 'exception';
const REASONS = ['Destinatário ausente', 'Endereço não localizado', 'Recusado no recebimento', 'Avaria na carga'];
export const isOwnFleet = (i: Item) => !!i.tags?.includes(OWN_FLEET);

/** One report_tracking_v1 call: the action moves the shipment, so the caller only reloads. */
export const reportTracking = (shipment: string, status: Status, description: string) =>
  run('report_tracking_v1', { shipment_id: shipment, source: 'own_fleet', status, external_id: crypto.randomUUID(), occurred_at: new Date().toISOString(), description });

export function TrackingTimeline({ item }: { item: Item }) {
  const { rows } = useQuery<TrackingRow>('tracking_list', { shipment_id: item.id });
  if (!rows.length) return null;
  return (
    <>
      <h4>Rastreio da frota própria</h4>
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
      <p>{last ? `${last.description ?? last.status} · ${dayjs(last.occurred_at).format('HH:mm')}` : 'Aguardando saída'}</p>
      <div className="sh-acts">
        {out
          ? <Button type="primary" size="large" icon={<CheckOutlined />} onClick={() => go('delivered', 'Entregue ao destinatário')}>Confirmar entrega</Button>
          : <Button type="primary" size="large" icon={<CarOutlined />} onClick={() => go('out_for_delivery', 'Motorista saiu para entrega')}>Saí para entrega</Button>}
        <Select<string> size="large" value={null as unknown as string} placeholder={<><WarningOutlined /> Não entreguei</>} aria-label={`Registrar problema em ${d.title}`}
          options={REASONS.map((r) => ({ value: r, label: r }))} onChange={(r) => go('exception', r)} />
      </div>
    </li>
  );
}

/** Driver view: the own-fleet deliveries assigned to the current user, one tap per state change. */
export function Deliveries({ rows, reload }: { rows: DeliveryRow[]; reload: () => unknown }) {
  return (
    <div className="k-pers">
      <Panel title={`Minhas entregas (${rows.length} ${rows.length === 1 ? 'pendente' : 'pendentes'})`}>
        {rows.length ? <ul className="sh-run">{rows.map((d) => <Run key={d.id} d={d} reload={reload} />)}</ul> : <Empty description="Nenhuma entrega atribuída a você" />}
      </Panel>
    </div>
  );
}

/** External carriers are only recorded: which carrier and its tracking number, no polling. */
export function CarrierFields({ row, refetch }: { row: ShipmentRow | undefined; refetch: () => unknown }) {
  const carriers = useQuery<CarrierRow>('carriers_list', {}).rows.filter((c) => c.mode !== 'own_fleet');
  if (!row) return null;
  const save = async (args: Record<string, unknown>) => { if (await run('update_shipment', { id: row.id, ...args })) await refetch(); };
  return (
    <>
      <h4>Transportadora externa</h4>
      <div className="sh-carrier-form">
        <label>Transportadora
          <Select<string> value={row.carrier_id ?? undefined} allowClear placeholder="Escolha a transportadora" aria-label="Transportadora"
            options={carriers.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => save({ carrier_id: v ?? null })} />
        </label>
        <label>Número de rastreio
          <Input key={row.id + (row.tracking_code ?? '')} defaultValue={row.tracking_code ?? ''} maxLength={64} placeholder="Informado pela transportadora" aria-label="Número de rastreio"
            onBlur={(e) => { if (e.target.value !== (row.tracking_code ?? '')) save({ tracking_code: e.target.value || null }); }} />
        </label>
      </div>
    </>
  );
}
