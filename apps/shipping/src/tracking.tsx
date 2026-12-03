import { useState } from 'react';
import { AutoComplete, Button, Empty, Input, Select, Timeline } from 'antd';
import { CarOutlined, CheckOutlined, EnvironmentOutlined, WarningOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { Panel, type Item } from './kit/workspace';

// Mirrors report_tracking_v1 in flutics.yaml; placeholder events.
export type Status = 'posted' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception';
export interface Tracking { shipment: string; status: Status; at: string; text: string }

const STAGE: Record<Status, string> = { posted: 'transito', in_transit: 'transito', out_for_delivery: 'transito', delivered: 'entregue', exception: 'ocorrencia' };
const ago = (h: number) => dayjs().add(-h, 'hour').toISOString();
const SEED: Tracking[] = [
  { shipment: 'f1', status: 'out_for_delivery', at: ago(1), text: 'Motorista saiu para entrega' },
];
const REASONS = ['Destinatário ausente', 'Endereço não localizado', 'Recusado no recebimento', 'Avaria na carga'];

export function useTracking(move: (id: string, stage: string, label: string) => void) {
  const [events, setEvents] = useState(SEED);
  const report = (shipment: string, status: Status, text: string, label: string) => {
    setEvents((all) => [{ shipment, status, at: new Date().toISOString(), text }, ...all]);
    move(shipment, STAGE[status], label);
  };
  return { events, report };
}

export function TrackingTimeline({ item, events }: { item: Item; events: Tracking[] }) {
  const mine = events.filter((e) => e.shipment === item.id);
  if (!mine.length) return null;
  return (
    <>
      <h4>Rastreio da frota própria</h4>
      <Timeline items={mine.map((e) => ({ children: <><b>{e.text}</b><div className="k-muted">{dayjs(e.at).format('DD/MM HH:mm')}</div></> }))} />
    </>
  );
}

/** Driver view: one tap per state change, no typing. */
export function Deliveries({ items, events, report }: { items: Item[]; events: Tracking[]; report: ReturnType<typeof useTracking>['report'] }) {
  const mine = items.filter(isOwnFleet);
  const open = mine.filter((i) => i.stage !== 'entregue');
  return (
    <div className="k-pers">
      <Panel title={`Minhas entregas (${open.length} ${open.length === 1 ? 'pendente' : 'pendentes'})`}>
        {mine.length ? (
          <ul className="sh-run">
            {mine.map((i) => {
              const last = events.find((e) => e.shipment === i.id);
              const done = i.stage === 'entregue';
              const out = !done && i.stage === 'transito' && last?.status === 'out_for_delivery';
              return (
                <li key={i.id} aria-label={i.title}>
                  <div><b>{i.title}</b><small><EnvironmentOutlined /> {i.sub}</small></div>
                  <p>{last ? `${last.text} · ${dayjs(last.at).format('HH:mm')}` : 'Aguardando saída'}</p>
                  {!done && (
                    <div className="sh-acts">
                      {out
                        ? <Button type="primary" size="large" icon={<CheckOutlined />} onClick={() => report(i.id, 'delivered', 'Entregue ao destinatário', 'Entregue')}>Confirmar entrega</Button>
                        : <Button type="primary" size="large" icon={<CarOutlined />} onClick={() => report(i.id, 'out_for_delivery', 'Motorista saiu para entrega', 'Em trânsito')}>Saí para entrega</Button>}
                      <Select<string> size="large" value={null as unknown as string} placeholder={<><WarningOutlined /> Não entreguei</>} aria-label={`Registrar problema em ${i.title}`}
                        options={REASONS.map((r) => ({ value: r, label: r }))} onChange={(r) => report(i.id, 'exception', r, 'Com ocorrência')} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <Empty description="Nenhuma entrega atribuída a você" />}
      </Panel>
    </div>
  );
}

const CARRIERS = ['Jadlog', 'Braspress', 'Rodonaves', 'Correios'];
export const isOwnFleet = (i: Item) => !!i.tags?.includes('Frota própria');

/** External carriers are only recorded: name and tracking number, no polling. */
export function CarrierFields({ item, patch }: { item: Item; patch: (id: string, p: Partial<Item>) => void }) {
  const [city, fromSub = ''] = (item.sub ?? '').split(' · ');
  const carrier = item.custom?.carrier ?? fromSub;
  const set = (p: Record<string, string>) => patch(item.id, {
    custom: { ...item.custom, ...p },
    ...(p.carrier !== undefined && { sub: [city, p.carrier].filter(Boolean).join(' · ') }),
  });
  return (
    <>
      <h4>Transportadora externa</h4>
      <div className="sh-carrier-form">
        <label>Transportadora<AutoComplete value={carrier} options={CARRIERS.map((value) => ({ value }))} onChange={(v: string) => set({ carrier: v })} maxLength={120} placeholder="Nome da transportadora" aria-label="Transportadora" /></label>
        <label>Número de rastreio<Input value={item.custom?.tracking ?? ''} onChange={(e) => set({ tracking: e.target.value })} maxLength={64} placeholder="Informado pela transportadora" aria-label="Número de rastreio" /></label>
      </div>
    </>
  );
}
