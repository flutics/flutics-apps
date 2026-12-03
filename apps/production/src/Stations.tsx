import { useState } from 'react';
import { Button, Empty, Input, Popconfirm, Tooltip } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Panel } from './kit/workspace';
import { STATIONS, type Station } from './data';

const KEY = 'flutics:production:stations';

/** Stations are company data; localStorage stands in for the `stations` table in this mock. */
export function useStations() {
  const [stations, setStations] = useState<Station[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      return Array.isArray(raw) ? raw : STATIONS;
    } catch { return STATIONS; }
  });
  const save = (next: Station[]) => {
    setStations(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: keep in memory */ }
  };
  return [stations, save] as const;
}

export function StationEditor({ stations, save }: { stations: Station[]; save: (s: Station[]) => void }) {
  const [name, setName] = useState('');
  const clean = name.trim();
  const taken = (n: string, except?: string) => stations.some((s) => s.id !== except && s.name.trim().toLowerCase() === n.trim().toLowerCase());
  const shift = (i: number, d: number) => { const s = [...stations]; const [x] = s.splice(i, 1); s.splice(i + d, 0, x); save(s); };
  return (
    <Panel title="Estações do chão de fábrica">
      {stations.length ? (
        <ol className="k-stage-list">
          {stations.map((s, i) => (
            <li key={s.id}>
              <Input value={s.name} maxLength={64} aria-label={`Nome da estação ${i + 1}`} status={!s.name.trim() || taken(s.name, s.id) ? 'error' : undefined}
                onChange={(e) => save(stations.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)))}
                onBlur={() => { if (!s.name.trim() || taken(s.name, s.id)) save(stations.map((x) => (x.id === s.id ? { ...x, name: `Estação ${i + 1} (${s.id})` } : x))); }} />
              <span className="k-btns">
                <Button type="text" size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => shift(i, -1)} aria-label={`Subir ${s.name}`} />
                <Button type="text" size="small" icon={<ArrowDownOutlined />} disabled={i === stations.length - 1} onClick={() => shift(i, 1)} aria-label={`Descer ${s.name}`} />
                <Tooltip title={s.op ? `${s.op} está em andamento nesta estação` : undefined}>
                  <Popconfirm title="Remover estação?" description="O histórico de paradas é mantido." okText="Remover" cancelText="Cancelar" disabled={!!s.op} onConfirm={() => save(stations.filter((x) => x.id !== s.id))}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={!!s.op} aria-label={`Remover ${s.name}`} />
                  </Popconfirm>
                </Tooltip>
              </span>
            </li>
          ))}
        </ol>
      ) : <Empty description="Nenhuma estação. Adicione a primeira abaixo." />}
      <form className="k-addfield" onSubmit={(e) => { e.preventDefault(); if (!clean || taken(clean)) return; save([...stations, { id: `s${Date.now().toString(36)}`, name: clean, status: 'idle', note: 'Sem ordem em curso' }]); setName(''); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da nova estação" maxLength={64} aria-label="Nome da nova estação" status={clean && taken(clean) ? 'error' : undefined} />
        <Button htmlType="submit" type="primary" icon={<PlusOutlined />} disabled={!clean || taken(clean)}>Adicionar estação</Button>
      </form>
    </Panel>
  );
}
