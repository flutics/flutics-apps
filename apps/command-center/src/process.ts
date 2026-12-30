import { ORDER_TO_CASH_BPMN } from './bpmn';
import './i18n';
import { localized } from './flutics-ui';

export type NodeKind = 'start' | 'end' | 'task' | 'gateway';
export interface PNode { id: string; kind: NodeKind; name: string; app?: string; lane: string; col: number; row: number }
export interface PEdge { from: string; to: string; event?: string }
export interface Process { nodes: PNode[]; edges: PEdge[]; lanes: string[]; cols: number }

const attr = (s: string, k: string) => new RegExp(`${k}=["']([^"']*)["']`).exec(s)?.[1];

const NODE_NAME = localized({
  'Order to cash': 'Order to cash',
  'Signed contract': 'Signed contract',
  'Confirm order': 'Confirm order',
  'Reserve stock': 'Reserve stock',
  'Open receivable': 'Open receivable',
  Produce: 'Produce',
  Ship: 'Ship',
  'Invoice and receive': 'Invoice and receive',
  'Close order': 'Close order',
  'Order closed': 'Order closed',
});

/** Reads the BPMN subset used by the catalog and lays it out as swimlanes by app. Message events become labels on the edge they sit on. */
export function parseProcess(xml: string = ORDER_TO_CASH_BPMN): Process {
  xml = xml.replace(/<!--[\s\S]*?-->/g, '');
  const messages = new Map([...xml.matchAll(/<(?:\w+:)?message\b([^>]*)\/>/g)].map((m) => [attr(m[1], 'id')!, attr(m[1], 'name')!]));
  const raw = new Map<string, { kind: NodeKind | 'event'; name: string; app?: string; message?: string }>();
  for (const m of xml.matchAll(/<(?:\w+:)?(startEvent|endEvent|task|parallelGateway|intermediateThrowEvent)\b([^>]*?)(\/>|>([\s\S]*?)<\/(?:\w+:)?\1>)/g)) {
    const [, tag, a, , body] = m;
    const kind = tag === 'startEvent' ? 'start' : tag === 'endEvent' ? 'end' : tag === 'task' ? 'task' : tag === 'parallelGateway' ? 'gateway' : 'event';
    raw.set(attr(a, 'id')!, { kind, name: attr(a, 'name') ?? '', app: attr(a, 'f:app'), message: messages.get(attr(body ?? '', 'messageRef') ?? '') });
  }
  const flows = [...xml.matchAll(/<(?:\w+:)?sequenceFlow\b([^>]*)\/>/g)].map((m) => ({ from: attr(m[1], 'sourceRef')!, to: attr(m[1], 'targetRef')! }));

  // Collapse events: a -> event -> b becomes a -> b labelled with the event.
  const edges: PEdge[] = [];
  for (const f of flows) {
    if (raw.get(f.from)?.kind === 'event') continue;
    let to = f.to; let event: string | undefined;
    const seen = new Set<string>();
    while (raw.get(to)?.kind === 'event' && !seen.has(to)) {
      seen.add(to);
      event = raw.get(to)!.message;
      const next = flows.find((x) => x.from === to);
      if (!next) { to = ''; break; }
      to = next.to;
    }
    if (raw.has(to)) edges.push({ from: f.from, to, event });
  }

  const ids = [...raw.keys()].filter((id) => raw.get(id)!.kind !== 'event');
  const col = new Map<string, number>();
  // Rework loops are cut: a node already being visited counts as depth -1.
  const visiting = new Set<string>();
  const depth = (id: string): number => {
    if (col.has(id)) return col.get(id)!;
    if (visiting.has(id)) return -1;
    visiting.add(id);
    col.set(id, Math.max(-1, ...edges.filter((e) => e.to === id).map((e) => depth(e.from))) + 1);
    visiting.delete(id);
    return col.get(id)!;
  };
  ids.forEach(depth);

  // Tasks sit in their app's lane; start/end/gateways borrow the lane of the neighbour they touch.
  const lane = new Map<string, string>();
  ids.forEach((id) => { const a = raw.get(id)!.app; if (a) lane.set(id, a); });
  const into = (id: string) => edges.filter((e) => e.to === id).map((e) => e.from);
  const out = (id: string) => edges.filter((e) => e.from === id).map((e) => e.to);
  // A fork follows the single task before it, a join the single task after it.
  ids.forEach((id) => {
    if (lane.has(id)) return;
    const k = raw.get(id)!.kind;
    const ref = k === 'start' || (k === 'gateway' && into(id).length > 1) ? out(id)[0] : into(id)[0];
    lane.set(id, lane.get(ref) ?? '');
  });

  const lanes = [...new Set(ids.map((id) => lane.get(id)!))];
  const nodes = ids.map((id): PNode => {
    const r = raw.get(id)!;
    return { id, kind: r.kind as NodeKind, name: (NODE_NAME as Record<string, string>)[r.name] ?? r.name, app: r.app, lane: lane.get(id)!, col: col.get(id)!, row: lanes.indexOf(lane.get(id)!) };
  });
  return { nodes, edges, lanes, cols: Math.max(0, ...nodes.map((n) => n.col)) + 1 };
}
