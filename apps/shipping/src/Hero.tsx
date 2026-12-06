import { reducedMotion } from './kit/charts';
import dayjs from 'dayjs';
import { departureStatus, type DepartureRow, type DepartureStatus } from './model';

const STATUS: Record<DepartureStatus, { label: string; cls: string }> = {
  ready: { label: 'Aguardando coleta', cls: 'ok' }, loading: { label: 'Em preparo', cls: 'wait' }, late: { label: 'Atrasado', cls: 'late' },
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

export function Board({ rows, onPick }: { rows: DepartureRow[]; onPick: () => void }) {
  const animate = !reducedMotion();
  return (
    <div className="sh-board" role="table" aria-label="Próximas saídas">
      <div className="sh-row sh-head" role="row"><span role="columnheader">Saída</span><span role="columnheader">Destino</span><span role="columnheader">Transportadora</span><span role="columnheader">Doca</span><span role="columnheader">Situação</span></div>
      {!rows.length && <p className="k-muted">Nenhuma coleta prevista para hoje.</p>}
      {rows.map((d, i) => {
        const { status, delay } = departureStatus(d);
        const st = STATUS[status];
        const time = dayjs(d.pickup_at).format('HH:mm');
        const dest = d.destination_city ?? d.title;
        return (
          <button key={d.id} className={`sh-row sh-${st.cls}`} role="row" onClick={onPick} aria-label={`${time}, ${dest}, ${d.carrier ?? 'sem transportadora'}, ${d.dock ?? 'sem doca'}, ${st.label}`}>
            <span className="sh-time" role="cell">{animate ? <Flap text={time} delay={i * 110} /> : time}</span>
            <span role="cell" className="sh-dest"><b>{dest}</b><small>{d.destination_uf ?? '—'} · {d.volumes} volumes</small></span>
            <span role="cell" className="sh-carrier">{d.carrier ?? '—'}</span>
            <span role="cell" className="sh-dock">{d.dock ?? '—'}</span>
            <span role="cell" className="sh-state"><i aria-hidden="true" />{st.label}{delay !== undefined && <small>atraso de {delay} min</small>}</span>
          </button>
        );
      })}
    </div>
  );
}
