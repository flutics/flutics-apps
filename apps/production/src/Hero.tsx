import { Ring, num, useMounted } from './kit/charts';
import { t } from './i18n';
import type { Station, StationStatus } from './model';

const STATUS: Record<StationStatus, { label: string; color: string; shape: string }> = {
  running: { get label() { return t('Running'); }, color: '#3DDC97', shape: '●' },
  setup: { get label() { return t('In setup'); }, color: '#F2A33A', shape: '◆' },
  down: { get label() { return t('Stopped'); }, color: '#FF6B6B', shape: '■' },
  idle: { get label() { return t('Idle'); }, color: '#98A2B3', shape: '○' },
};

/** One lane per station: OEE ring, current order and a belt whose fill is the order's progress. */
export function Floor({ stations }: { stations: Station[] }) {
  const on = useMounted();
  if (!stations.length) return <p className="pr-op">{t('No stations yet. Add one in Customize.')}</p>;
  return (
    <ul className="pr-floor" aria-label={t('Factory stations')}>
      {stations.map((s, i) => {
        const st = STATUS[s.status];
        const pct = s.plan ? Math.min(100, Math.round(((s.done ?? 0) / s.plan) * 100)) : 0;
        return (
          <li key={s.id} className={`pr-lane pr-${s.status}`} style={{ '--st': st.color } as React.CSSProperties}>
            <Ring value={s.plan ? pct : 0} size={64} color={st.color} sub={t('Order progress at {{name}}', { name: s.name })} />
            <div className="pr-body">
              <div className="pr-top"><b>{s.name}</b><span className="pr-st"><i aria-hidden="true">{st.shape}</i>{st.label}</span></div>
              <div className="pr-op">{s.op ?? s.note}</div>
              {s.op && (
                <div className="pr-belt" role="img" aria-label={t('{{pct}}% of the order', { pct })}>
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
