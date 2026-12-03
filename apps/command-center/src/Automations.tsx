import { useMemo, useState } from 'react';
import { Button, Segmented, Switch, Table, message } from 'antd';
import { FAILURES, SUBS, subStatus, type Sub } from './flow-data';
import { StatusGlyph } from './status';

type Filter = 'all' | 'failed' | 'paused';

export function Automations() {
  const [subs, setSubs] = useState<Sub[]>(SUBS);
  const [failures, setFailures] = useState(FAILURES);
  const [filter, setFilter] = useState<Filter>('all');
  const events = new Set(subs.map((s) => s.event)).size;
  const delivered = subs.reduce((a, s) => a + s.ok, 0);
  const failed = failures.length;
  const rows = useMemo(() => subs.filter((s) => filter === 'all' || (filter === 'failed' ? s.failed > 0 : !s.on)), [subs, filter]);
  const toggle = (id: string, on: boolean) => setSubs((all) => all.map((s) => (s.id === id ? { ...s, on } : s)));
  const retry = (f: (typeof FAILURES)[number]) => {
    setFailures((all) => all.filter((x) => x.id !== f.id));
    setSubs((all) => all.map((s) => (s.id === f.sub ? { ...s, failed: Math.max(0, s.failed - 1), ok: s.ok + 1 } : s)));
    message.success(`Nova tentativa enviada para ${f.order}.`);
  };
  const name = (id: string) => subs.find((s) => s.id === id)!;

  return (
    <div className="cc-stack">
      <section className="cc-kpis" aria-label="Resumo das automações">
        <div><b>{events}</b><span>eventos publicados</span></div>
        <div><b>{subs.filter((s) => s.on).length}</b><span>assinaturas ativas de {subs.length}</span></div>
        <div><b>{delivered}</b><span>entregas bem-sucedidas</span></div>
        <div className={failed ? 'cc-bad' : ''}><b>{failed}</b><span>aguardando nova tentativa</span></div>
      </section>

      <section className="cc-frame" aria-label="Assinaturas">
        <div className="cc-fhead">
          <h2>Quem reage a cada evento</h2>
          <Segmented<Filter> value={filter} onChange={setFilter} options={[{ label: 'Todas', value: 'all' }, { label: 'Com falha', value: 'failed' }, { label: 'Pausadas', value: 'paused' }]} />
        </div>
        <Table<Sub> size="middle" pagination={false} rowKey="id" dataSource={rows} scroll={{ x: 760 }} locale={{ emptyText: 'Nenhuma assinatura neste filtro.' }}
          columns={[
            { title: 'Evento', dataIndex: 'event', render: (v, s) => <span><b className="cc-mono">{v}</b><br /><span className="cc-note">publicado por {s.publisher}</span></span> },
            { title: 'Reação', dataIndex: 'action', render: (v, s) => <span><b>{s.consumer}</b><br /><span className="cc-note"><span className="cc-mono">{v}</span>. {s.note}</span></span> },
            { title: 'Estado', key: 'st', render: (_, s) => { const x = subStatus(s); return <span className="cc-status"><StatusGlyph status={x.status} />{x.label}</span>; } },
            { title: 'Entregas', key: 'n', align: 'right', render: (_, s) => <span>{s.ok}<br /><span className="cc-note">{s.failed ? `${s.failed} com falha` : s.retrying ? `${s.retrying} em nova tentativa` : s.last}</span></span> },
            { title: 'Ativa', key: 'on', align: 'center', render: (_, s) => <Switch checked={s.on} disabled={s.planned} onChange={(v) => toggle(s.id, v)} aria-label={`${s.on ? 'Pausar' : 'Ativar'} ${s.consumer}: ${s.action}`} /> },
          ]} />
      </section>

      <section className="cc-frame" aria-label="Falhas">
        <div className="cc-fhead"><h2>Falhas para revisar</h2><span className="cc-note">As tentativas automáticas se esgotaram.</span></div>
        {failures.length === 0 ? <p className="cc-note">Nenhuma falha pendente.</p> : (
          <ul className="cc-failures">
            {failures.map((f) => (
              <li key={f.id}>
                <StatusGlyph status="critical" />
                <div><b>{f.order}</b>, {name(f.sub).consumer}<br /><span className="cc-note">{f.reason} <span className="cc-mono">{name(f.sub).action}</span>, {f.at}{!name(f.sub).on && '. Assinatura pausada: retome para tentar de novo.'}</span></div>
                <Button size="small" disabled={!name(f.sub).on} title={name(f.sub).on ? undefined : 'Retome a assinatura para tentar de novo'} onClick={() => retry(f)}>Tentar de novo</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
