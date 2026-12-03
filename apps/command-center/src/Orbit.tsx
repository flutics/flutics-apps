import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { alertText, describe, FLOWS, STATUS_LABEL, type Slug, type getOverview } from './data';
import { StatusGlyph } from './status';

const C = 500;
const RING = 345;
const ARC = 468;
const STEP = 360 / 9;

function point(deg: number, r: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
}

function arc(from: number, to: number, r: number) {
  // Lower-half arcs run backwards so their labels read left to right.
  const mid = (from + to) / 2;
  const flip = mid > 90 && mid < 270;
  const a = point(flip ? to : from, r);
  const b = point(flip ? from : to, r);
  return `M${a.x} ${a.y} A${r} ${r} 0 0 ${flip ? 0 : 1} ${b.x} ${b.y}`;
}

/** Straight segment trimmed at both ends so it stops outside the circles it joins. */
function segment(a: { x: number; y: number }, b: { x: number; y: number }, trimA: number, trimB: number) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  return { x1: a.x + ux * trimA, y1: a.y + uy * trimA, x2: b.x - ux * trimB, y2: b.y - uy * trimB };
}

type Props = {
  data: ReturnType<typeof getOverview>;
  selected: Slug;
  onSelect: (slug: Slug) => void;
};

export function Orbit({ data, selected, onSelect }: Props) {
  const { subsystems, links, summary } = data;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const at = (slug: Slug) => point(subsystems.findIndex((s) => s.slug === slug) * STEP, RING);
  const linked = (a: Slug, b: Slug) => links.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

  const onKey = (e: KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    buttons.current[(i + delta + subsystems.length) % subsystems.length]?.focus();
  };

  const groups = [...new Set(subsystems.map((s) => s.group))].map((name) => {
    const idx = subsystems.flatMap((s, i) => (s.group === name ? [i] : []));
    return { name, from: idx[0] * STEP - 15, to: idx[idx.length - 1] * STEP + 15 };
  });

  return (
    <div className="cc-stage">
      <div className="cc-orbit">
        <svg viewBox="0 0 1000 1000" aria-hidden="true">
          <defs>
            <marker id="cc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d="M0 0 10 5 0 10Z" className="cc-arrowhead" />
            </marker>
          </defs>
          <g className="cc-drift">
            <circle cx={C} cy={C} r={235} className="cc-ring" strokeDasharray="2 14" />
            <circle cx={C} cy={C} r={RING} className="cc-ring" strokeDasharray="90 6" />
          </g>
          {groups.map((g, i) => (
            <g key={g.name}>
              <path d={arc(g.from, g.to, ARC)} className="cc-grouparc" />
              <path id={`cc-group-${i}`} d={arc(g.from - 10, g.to + 10, ARC)} fill="none" />
              <text className="cc-grouplabel" dy="-8">
                <textPath href={`#cc-group-${i}`} startOffset="50%" textAnchor="middle">{g.name}</textPath>
              </text>
            </g>
          ))}
          {subsystems.map((s) => (
            <line key={s.slug} {...segment({ x: C, y: C }, at(s.slug), 125, 70)} className={s.slug === selected ? 'cc-spoke cc-on' : 'cc-spoke'} />
          ))}
          {FLOWS.map((f) => {
            const cls = ['cc-flow', linked(f.from, f.to) && 'cc-alerted', (f.from === selected || f.to === selected) && 'cc-on'];
            const line = segment(at(f.from), at(f.to), 66, 66);
            return (
              <line key={`${f.from}-${f.to}`} {...line} className={cls.filter(Boolean).join(' ')} markerEnd="url(#cc-arrow)" markerStart={f.both ? 'url(#cc-arrow)' : undefined} />
            );
          })}
          {links.map(([a, b]) => (
            <circle key={`${a}-${b}`} cx={(at(a).x + at(b).x) / 2} cy={(at(a).y + at(b).y) / 2} r="9" className="cc-linkdot" />
          ))}
          <circle cx={C} cy={C} r="108" className="cc-hubtrack" />
          {summary.index !== null && (
            <circle cx={C} cy={C} r="108" className={`cc-hubarc cc-${summary.band}`} pathLength={100} strokeDasharray={`${summary.index} 100`} transform={`rotate(-90 ${C} ${C})`} />
          )}
        </svg>

        <div className="cc-hub" role="group" aria-label="Saúde da empresa">
          <span className="cc-hubname">Flutics</span>
          <strong>{summary.index ?? '—'}</strong>
          <span>{summary.partial ? 'Parcial' : summary.bandLabel}</span>
        </div>

        {subsystems.map((s, i) => {
          const p = point(i * STEP, RING);
          return (
            <div key={s.slug} className="cc-slot" style={{ left: `${p.x / 10}%`, top: `${p.y / 10}%`, '--cc-id': s.color } as CSSProperties}>
              <button
                ref={(el) => { buttons.current[i] = el; }}
                type="button"
                className={`cc-node cc-is-${s.status}`}
                aria-label={describe(s)}
                aria-pressed={s.slug === selected}
                title={describe(s)}
                onClick={() => onSelect(s.slug)}
                onKeyDown={(e) => onKey(e, i)}
              >
                <svg viewBox="0 0 80 80" aria-hidden="true">
                  <circle cx="40" cy="40" r="37" className="cc-nodetrack" />
                  {s.score !== null && (
                    <circle cx="40" cy="40" r="37" className="cc-scorearc" pathLength={100} strokeDasharray={`${s.score} 100`} transform="rotate(-90 40 40)" />
                  )}
                </svg>
                <span className="cc-nodeshort">{s.short}</span>
                <span className="cc-nodescore">{s.score ?? '—'}</span>
                <span className="cc-nodeglyph"><StatusGlyph status={s.status} size={20} /></span>
                {s.alerts > 0 && <span className="cc-chip" title={alertText(s.alerts)}>{s.alerts}</span>}
              </button>
              <div className="cc-caption" aria-hidden="true">
                <b className={s.label === s.short ? 'cc-repeat' : undefined}>{s.label}</b>
                <span>{s.score === null ? 'Não conectado' : STATUS_LABEL[s.status]}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="cc-coverage">
        {summary.known} de {summary.total} fontes, atualizado há {data.updatedMin} min
      </p>
    </div>
  );
}
