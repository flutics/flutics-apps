import { reducedMotion } from './kit/charts';
import { DEPARTURES, type Departure } from './data';

const STATUS: Record<Departure['status'], { label: string; cls: string }> = {
  boarding: { label: 'Embarcando', cls: 'go' }, ready: { label: 'Pronto', cls: 'ok' }, loading: { label: 'Carregando', cls: 'wait' }, late: { label: 'Atrasado', cls: 'late' },
};

/** A single tile that flips each character in turn, like a station departures board. */
function Flap({ text, delay }: { text: string; delay: number }) {
  return (
    <span className="sh-flap" aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={i} className="sh-ch" style={{ animationDelay: `${delay + i * 35}ms` }} aria-hidden="true"><span>{ch === ' ' ? ' ' : ch}</span></span>
      ))}
    </span>
  );
}

export function Board({ onPick }: { onPick: (code: string) => void }) {
  const animate = !reducedMotion();
  return (
    <div className="sh-board" role="table" aria-label="Próximas saídas">
      <div className="sh-row sh-head" role="row"><span role="columnheader">Saída</span><span role="columnheader">Destino</span><span role="columnheader">Transportadora</span><span role="columnheader">Doca</span><span role="columnheader">Situação</span></div>
      {DEPARTURES.map((d, i) => {
        const st = STATUS[d.status];
        return (
          <button key={d.id} className={`sh-row sh-${st.cls}`} role="row" onClick={() => onPick(d.code)} aria-label={`${d.time}, ${d.dest}, ${d.carrier}, ${d.dock}, ${st.label}`}>
            <span className="sh-time" role="cell">{animate ? <Flap text={d.time} delay={i * 110} /> : d.time}</span>
            <span role="cell" className="sh-dest"><b>{d.dest}</b><small>{d.uf} · {d.volumes} volumes</small></span>
            <span role="cell" className="sh-carrier">{d.carrier}</span>
            <span role="cell" className="sh-dock">{d.dock}</span>
            <span role="cell" className="sh-state"><i aria-hidden="true" />{st.label}{d.delay && <small>atraso de {d.delay} min</small>}</span>
          </button>
        );
      })}
    </div>
  );
}
