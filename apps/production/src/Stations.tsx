import { useState } from 'react';
import { Button, Empty, Input, Popconfirm, Tooltip } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { run } from './kit/backend';
import { Panel } from './kit/workspace';
import type { Station } from './model';

/** Stations live in the `stations` table; each edit is one save_station call, then the list reloads. */
export function StationEditor({ stations, refetch }: { stations: Station[]; refetch: () => unknown }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = name.trim();
  const taken = (n: string, except?: string) => stations.some((s) => s.id !== except && s.name.trim().toLowerCase() === n.trim().toLowerCase());
  const save = async (args: Record<string, unknown>[]) => {
    setBusy(true);
    const done = await Promise.all(args.map((a) => run('save_station', a)));
    await refetch();
    setBusy(false);
    return done.every(Boolean);
  };
  const rename = (s: Station, value: string) => { if (value.trim() && value.trim() !== s.name && !taken(value, s.id)) save([{ id: s.id, name: value.trim() }]); };
  const shift = (i: number, d: number) => save([{ id: stations[i].id, position: stations[i + d].position }, { id: stations[i + d].id, position: stations[i].position }]);
  return (
    <Panel title="Estações do chão de fábrica">
      {stations.length ? (
        <ol className="k-stage-list">
          {stations.map((s, i) => (
            <li key={`${s.id}:${s.name}`}>
              <Input defaultValue={s.name} maxLength={64} aria-label={`Nome da estação ${i + 1}`} disabled={busy}
                onBlur={(e) => rename(s, e.target.value)} onPressEnter={(e) => e.currentTarget.blur()} />
              <span className="k-btns">
                <Button type="text" size="small" icon={<ArrowUpOutlined />} disabled={busy || i === 0} onClick={() => shift(i, -1)} aria-label={`Subir ${s.name}`} />
                <Button type="text" size="small" icon={<ArrowDownOutlined />} disabled={busy || i === stations.length - 1} onClick={() => shift(i, 1)} aria-label={`Descer ${s.name}`} />
                <Tooltip title={s.op ? `${s.op} está em andamento nesta estação` : undefined}>
                  <Popconfirm title="Remover estação?" description="O histórico de paradas é mantido." okText="Remover" cancelText="Cancelar" disabled={!!s.op} onConfirm={() => save([{ id: s.id, active: false, name: `${s.name.slice(0, 40)} (removida ${s.id.slice(0, 8)})` }])}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={busy || !!s.op} aria-label={`Remover ${s.name}`} />
                  </Popconfirm>
                </Tooltip>
              </span>
            </li>
          ))}
        </ol>
      ) : <Empty description="Nenhuma estação. Adicione a primeira abaixo." />}
      <form className="k-addfield" onSubmit={async (e) => { e.preventDefault(); if (!clean || taken(clean) || busy) return; if (await save([{ id: crypto.randomUUID(), name: clean, position: Math.max(-1, ...stations.map((x) => x.position)) + 1 }])) setName(''); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da nova estação" maxLength={64} aria-label="Nome da nova estação" status={clean && taken(clean) ? 'error' : undefined} />
        <Button htmlType="submit" type="primary" icon={<PlusOutlined />} disabled={!clean || taken(clean) || busy} loading={busy}>Adicionar estação</Button>
      </form>
    </Panel>
  );
}
