import { brl } from './kit/charts';
import { KINDS, KIND_LABEL, RISK, noticeIn, type Contract } from './model';

const W = 800, H = 430, CX = 400, CY = 410, R = 380, MAX = 180;
const radius = (days: number) => R * Math.sqrt(Math.min(days, MAX) / MAX);
const RINGS = [30, 60, 90, 180];

function place(c: Contract, all: Contract[]) {
  const k = KINDS.indexOf(c.kind);
  const mates = all.filter((x) => x.kind === c.kind);
  const idx = mates.indexOf(c);
  const theta = (180 - 45 * (k + (idx + 0.5) / mates.length)) * (Math.PI / 180);
  const r = radius(Math.max(c.endIn, 6));
  return { x: ((CX + r * Math.cos(theta)) / W) * 100, y: ((CY - r * Math.sin(theta)) / H) * 100 };
}

/** Radar of contract expiries: distance from the centre is days until the end date; shape and colour are risk. */
export function Radar({ contracts, selected, onSelect }: { contracts: Contract[]; selected: string; onSelect: (id: string) => void }) {
  return (
    <div className="lg-radar" role="group" aria-label="Radar de vencimentos">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id="lg-sweepg" x1="1" x2="0"><stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        {KINDS.map((k, i) => {
          const a = (180 - 45 * i) * (Math.PI / 180);
          return <line key={k} x1={CX} y1={CY} x2={CX + R * Math.cos(a)} y2={CY - R * Math.sin(a)} className="lg-spoke" />;
        })}
        {RINGS.map((d) => <path key={d} d={`M${CX - radius(d)},${CY} A${radius(d)},${radius(d)} 0 0 1 ${CX + radius(d)},${CY}`} className="lg-ring" />)}
        {RINGS.map((d) => <text key={d} x={CX + 8} y={CY - radius(d) + 14} className="lg-rl">{d} dias</text>)}
        <g className="lg-sweep"><path d={`M${CX},${CY} L${CX},${CY - R} A${R},${R} 0 0 0 ${CX - R * Math.sin(0.5)},${CY - R * Math.cos(0.5)} Z`} fill="url(#lg-sweepg)" /><line x1={CX} y1={CY} x2={CX} y2={CY - R} className="lg-arm" /></g>
        {KINDS.map((k, i) => {
          const a = (180 - 45 * (i + 0.5)) * (Math.PI / 180);
          return <text key={k} x={CX + (R + 6) * Math.cos(a) * 0.86} y={CY - (R + 6) * Math.sin(a) * 0.86 + 2} textAnchor="middle" className="lg-kind">{KIND_LABEL[k]}</text>;
        })}
      </svg>
      {contracts.map((c) => {
        const p = place(c, contracts);
        const size = 16 + Math.min(18, Math.sqrt(c.value / 100000) * 0.9);
        return (
          <button key={c.id} className={`lg-dot lg-${c.risk}${c.id === selected ? ' lg-on' : ''}`} onClick={() => onSelect(c.id)} aria-pressed={c.id === selected}
            aria-label={`${c.title}, ${c.party}, vence em ${c.endIn} dias, risco ${RISK[c.risk].label.toLowerCase()}`}
            style={{ left: `${p.x}%`, top: `${p.y}%`, width: size, height: size, ['--rk' as string]: RISK[c.risk].color }} />
        );
      })}
    </div>
  );
}

export function Selected({ c, onOpen }: { c: Contract; onOpen: () => void }) {
  const left = noticeIn(c);
  return (
    <div className="lg-sel">
      <span className="lg-chip" style={{ ['--rk' as string]: RISK[c.risk].color }}><i className={`lg-shape lg-${c.risk}`} />Risco {RISK[c.risk].label.toLowerCase()}</span>
      <h3>{c.title}</h3>
      <p>{c.party} · {KIND_LABEL[c.kind]}</p>
      <dl>
        <div><dt>Vence em</dt><dd>{c.endIn} dias</dd></div>
        <div><dt>Valor</dt><dd>{c.value ? brl(c.value, true) : '—'}</dd></div>
        <div><dt>Renovação</dt><dd>{c.auto ? 'Automática' : 'Manual'}</dd></div>
      </dl>
      {c.notice > 0 && (
        <p className={left < 0 ? 'lg-warn' : 'lg-ok'}>{left < 0 ? `O prazo de aviso de ${c.notice} dias passou há ${-left} dias.` : `Aviso prévio de ${c.notice} dias deve sair em ${left} dias.`}</p>
      )}
      <button className="lg-open" onClick={onOpen}>Ver contrato</button>
    </div>
  );
}
