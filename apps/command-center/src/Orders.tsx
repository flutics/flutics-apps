import { useMemo, useState, type KeyboardEvent } from 'react';
import { Button, Table, message } from 'antd';
import { brl } from './format';
import { LEAVE_EVENT, ORDERS, STAGES, SUBS, type Order, type StageKey } from './flow-data';
import { parseProcess } from './process';
import { StatusGlyph } from './status';

const NODE_W = 128, NODE_H = 46, LANE_H = 92, PAD_L = 118, PAD_T = 18, COL_W = 134;
const APP_NAME: Record<string, string> = { sales: 'Vendas', inventory: 'Estoque', billing: 'Faturamento', production: 'Produção', shipping: 'Expedição' };

function ProcessMap({ counts, selected, onSelect }: { counts: Record<string, number>; selected: string | null; onSelect: (id: string | null) => void }) {
  const p = useMemo(() => parseProcess(), []);
  const W = PAD_L + p.cols * COL_W, H = PAD_T * 2 + p.lanes.length * LANE_H;
  const pos = (id: string) => { const n = p.nodes.find((x) => x.id === id)!; return { x: PAD_L + n.col * COL_W + COL_W / 2, y: PAD_T + n.row * LANE_H + LANE_H / 2, n }; };
  const half = (k: string) => (k === 'task' ? NODE_W / 2 : 11);
  const key = (id: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(selected === id ? null : id); } };
  return (
    <div className="cc-mapscroll">
      <svg className="cc-map" viewBox={`0 0 ${W} ${H}`} style={{ minWidth: W }} role="group" aria-label="Processo do pedido ao recebimento">
        {p.lanes.map((l, i) => (
          <g key={l}>
            <rect x="0" y={PAD_T + i * LANE_H} width={W} height={LANE_H} className={i % 2 ? 'cc-lane cc-alt' : 'cc-lane'} />
            <text x="14" y={PAD_T + i * LANE_H + LANE_H / 2 + 5} className="cc-lanename">{APP_NAME[l] ?? l}</text>
          </g>
        ))}
        {p.edges.map((e) => {
          const a = pos(e.from), b = pos(e.to);
          const x1 = a.x + half(a.n.kind), x2 = b.x - half(b.n.kind), mx = (x1 + x2) / 2;
          return (
            <g key={`${e.from}-${e.to}`}>
              <path d={`M${x1},${a.y} C${mx},${a.y} ${mx},${b.y} ${x2},${b.y}`} className="cc-edge" />
              {e.event && <g transform={`translate(${mx},${(a.y + b.y) / 2})`}><rect x="-5" y="-5" width="10" height="10" rx="5" className="cc-evdot" /></g>}
            </g>
          );
        })}
        {p.nodes.map((n) => {
          const { x, y } = pos(n.id);
          if (n.kind === 'task') {
            const c = counts[n.id] ?? 0;
            return (
              <g key={n.id} transform={`translate(${x - NODE_W / 2},${y - NODE_H / 2})`} role="button" tabIndex={0} aria-pressed={selected === n.id} aria-label={`${n.name}, ${APP_NAME[n.app!]}, ${c} pedidos`}
                 className={`cc-task${selected === n.id ? ' cc-sel' : ''}`} onClick={() => onSelect(selected === n.id ? null : n.id)} onKeyDown={key(n.id)}>
                <rect width={NODE_W} height={NODE_H} rx="10" />
                <text x={NODE_W / 2} y={NODE_H / 2 + 5} textAnchor="middle" className="cc-tasktext">{n.name}</text>
                {c > 0 && <g transform={`translate(${NODE_W - 4},-2)`}><circle r="11" className="cc-badge" /><text textAnchor="middle" y="4" className="cc-badgetext">{c}</text></g>}
              </g>
            );
          }
          return n.kind === 'gateway'
            ? <path key={n.id} transform={`translate(${x},${y})`} d="M0,-12 12,0 0,12 -12,0Z" className="cc-gate" />
            : <circle key={n.id} cx={x} cy={y} r="10" className={n.kind === 'start' ? 'cc-start' : 'cc-end'} />;
        })}
        {p.edges.filter((e) => e.event).map((e) => {
          const a = pos(e.from), b = pos(e.to), x1 = a.x + half(a.n.kind), x2 = b.x - half(b.n.kind);
          return <text key={`l-${e.from}-${e.to}`} x={(x1 + x2) / 2} y={(a.y + b.y) / 2 + (a.y === b.y ? 22 : 24)} textAnchor="middle" className="cc-evlabel">{e.event!.split('.')[1]}</text>;
        })}
      </svg>
    </div>
  );
}

export function Orders() {
  const [orders, setOrders] = useState<Order[]>(ORDERS);
  const [sel, setSel] = useState<string | null>(null);
  const p = useMemo(() => parseProcess(), []);
  const nodeOf = (k: StageKey) => STAGES.find((s) => s.key === k)!.node;
  const counts = useMemo(() => orders.reduce<Record<string, number>>((a, o) => ({ ...a, [nodeOf(o.stage)]: (a[nodeOf(o.stage)] ?? 0) + 1 }), {}), [orders]);
  const total = orders.reduce((a, o) => a + o.value, 0);
  const shown = sel ? orders.filter((o) => nodeOf(o.stage) === sel) : orders;
  const stuck = orders.filter((o) => o.stuck).length;

  const advance = (o: Order) => {
    const i = STAGES.findIndex((s) => s.key === o.stage);
    const next = STAGES[i + 1];
    const event = LEAVE_EVENT[o.stage];
    if (!next || !event) return;
    setOrders((all) => all.map((x) => (x.id === o.id ? { ...x, stage: next.key, days: 0, stuck: undefined } : x)));
    const reacts = SUBS.filter((x) => x.event === event && x.on).map((x) => x.consumer);
    message.success(`${o.number} segue para ${next.label}. Evento ${event} publicado${reacts.length ? `; reage: ${reacts.join(', ')}` : ''}.`);
  };

  return (
    <div className="cc-stack">
      <section className="cc-frame" aria-label="Funil de pedidos">
        <div className="cc-fhead"><h2>Pedidos em andamento</h2><span className="cc-note">{orders.length} pedidos, {brl(total)}{stuck ? `, ${stuck} parados` : ''}</span></div>
        <ol className="cc-funnel">
          {STAGES.map((s) => {
            const list = orders.filter((o) => o.stage === s.key);
            const v = list.reduce((a, o) => a + o.value, 0);
            return (
              <li key={s.key} style={{ flexGrow: Math.max(1, v) }} className={sel === s.node ? 'cc-on' : ''}>
                <button onClick={() => setSel(sel === s.node ? null : s.node)} aria-pressed={sel === s.node}>
                  <span>{s.label}</span><b>{list.length}</b><small>{brl(v, true)}</small>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="cc-stage cc-processstage" aria-label="Mapa do processo">
        <div className="cc-fhead cc-light"><h2>Do contrato ao recebimento</h2><span>Cada ponto no caminho é um evento publicado, e o próximo aplicativo reage sozinho.</span></div>
        <ProcessMap counts={counts} selected={sel} onSelect={setSel} />
        <p className="cc-legend">Fonte: catálogo de processos (BPMN 2.0), {p.nodes.filter((n) => n.kind === 'task').length} etapas em {p.lanes.length} aplicativos.</p>
      </section>

      <section className="cc-frame" aria-label="Pedidos">
        <div className="cc-fhead"><h2>{sel ? `Pedidos em ${STAGES.find((s) => s.node === sel)?.label.toLowerCase() ?? 'etapa'}` : 'Todos os pedidos'}</h2>{sel && <Button size="small" onClick={() => setSel(null)}>Limpar filtro</Button>}</div>
        <Table<Order> size="middle" pagination={false} rowKey="id" dataSource={shown} scroll={{ x: 640 }} locale={{ emptyText: 'Nenhum pedido nesta etapa.' }}
          columns={[
            { title: 'Pedido', dataIndex: 'number', render: (v, o) => <span><b>{v}</b><br /><span className="cc-note">{o.customer}</span></span> },
            { title: 'Valor', dataIndex: 'value', align: 'right', render: (v) => brl(v) },
            { title: 'Etapa', dataIndex: 'stage', render: (k: StageKey, o) => (
              <span className="cc-stagecell">{o.stuck ? <StatusGlyph status="warning" /> : <StatusGlyph status="healthy" />}<span>{STAGES.find((s) => s.key === k)!.label}<br /><span className="cc-note">{o.stuck ?? `${o.days === 0 ? 'hoje' : `há ${o.days} d`}`}</span></span></span>
            ) },
            { title: '', key: 'go', align: 'right', render: (_, o) => (o.stage === 'closed' ? null : (
              <Button size="small" type="primary" ghost onClick={() => advance(o)} aria-label={`Avançar ${o.number} para ${STAGES[STAGES.findIndex((s) => s.key === o.stage) + 1].label}`}>Avançar</Button>
            )) },
          ]} />
      </section>
    </div>
  );
}
