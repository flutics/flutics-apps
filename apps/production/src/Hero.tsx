import { Ring, num, useMounted } from './kit/charts';
import { type Station, type StationStatus } from './data';

const STATUS: Record<StationStatus, { label: string; color: string; shape: string }> = {
  running: { label: 'Produzindo', color: '#3DDC97', shape: '●' },
  setup: { label: 'Em setup', color: '#F2A33A', shape: '◆' },
  down: { label: 'Parada', color: '#FF6B6B', shape: '■' },
  idle: { label: 'Ociosa', color: '#98A2B3', shape: '○' },
};

/** One lane per station: OEE ring, current order and a belt whose fill is the order's progress. */
export function Floor({ stations }: { stations: Station[] }) {
  const on = useMounted();
  if (!stations.length) return <p className="pr-op">Nenhuma estação cadastrada. Adicione em Personalizar.</p>;
  return (
    <ul className="pr-floor" aria-label="Estações da fábrica">
      {stations.map((s, i) => {
        const st = STATUS[s.status];
        const pct = s.plan ? Math.round(((s.done ?? 0) / s.plan) * 100) : 0;
        return (
          <li key={s.id} className={`pr-lane pr-${s.status}`} style={{ '--st': st.color } as React.CSSProperties}>
            <Ring value={s.oee ?? 0} size={64} color={st.color} label={s.oee === undefined ? '—' : undefined} sub={s.oee === undefined ? `${s.name} sem OEE ainda` : `OEE de ${s.name}`} />
            <div className="pr-body">
              <div className="pr-top"><b>{s.name}</b><span className="pr-st"><i aria-hidden="true">{st.shape}</i>{st.label}</span></div>
              <div className="pr-op">{s.op ? `${s.op} · ${s.product}` : s.note}</div>
              {s.op && (
                <div className="pr-belt" role="img" aria-label={`${pct}% da ordem`}>
                  <i style={{ width: on ? `${pct}%` : 0, transitionDelay: `${i * 90}ms` }} />
                  <span>{num(s.done ?? 0)} / {num(s.plan ?? 0)}</span>
                </div>
              )}
              {s.op && s.note && <div className="pr-note">{s.note}</div>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
