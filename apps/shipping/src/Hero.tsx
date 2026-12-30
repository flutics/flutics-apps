import { reducedMotion } from './kit/charts';
import { t } from './i18n';
import dayjs from 'dayjs';
import { departureStatus, type DepartureRow, type DepartureStatus } from './model';

const STATUS: Record<DepartureStatus, { label: string; cls: string }> = {
  ready: { get label() { return t('Waiting for pickup'); }, cls: 'ok' },
  loading: { get label() { return t('Preparing'); }, cls: 'wait' },
  late: { get label() { return t('Late'); }, cls: 'late' },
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
    <div className="sh-board" role="table" aria-label={t('Upcoming departures')}>
      <div className="sh-row sh-head" role="row"><span role="columnheader">{t('Departure')}</span><span role="columnheader">{t('Destination')}</span><span role="columnheader">{t('Carrier')}</span><span role="columnheader">{t('Dock')}</span><span role="columnheader">{t('Status')}</span></div>
      {!rows.length && <p className="k-muted">{t('No pickups scheduled for today.')}</p>}
      {rows.map((d, i) => {
        const { status, delay } = departureStatus(d);
        const st = STATUS[status];
        const time = dayjs(d.pickup_at).format('HH:mm');
        const dest = d.destination_city ?? d.title;
        return (
          <button key={d.id} className={`sh-row sh-${st.cls}`} role="row" onClick={onPick} aria-label={`${time}, ${dest}, ${d.carrier ?? t('no carrier')}, ${d.dock ?? t('no dock')}, ${st.label}`}>
            <span className="sh-time" role="cell">{animate ? <Flap text={time} delay={i * 110} /> : time}</span>
            <span role="cell" className="sh-dest"><b>{dest}</b><small>{d.destination_uf ?? '—'} · {t('{{n}} volumes', { n: d.volumes })}</small></span>
            <span role="cell" className="sh-carrier">{d.carrier ?? '—'}</span>
            <span role="cell" className="sh-dock">{d.dock ?? '—'}</span>
            <span role="cell" className="sh-state"><i aria-hidden="true" />{st.label}{delay !== undefined && <small>{t('{{n}} min late', { n: delay })}</small>}</span>
          </button>
        );
      })}
    </div>
  );
}
