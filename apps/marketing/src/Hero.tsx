import { Tooltip } from 'antd';
import dayjs from 'dayjs';
import { useMounted, brl } from './kit/charts';
import { channel, type Flight } from './model';

const FROM = -14, TO = 70, SPAN = TO - FROM;
const pos = (d: number) => ((d - FROM) / SPAN) * 100;

/** Campaign flights across the next ten weeks; the fill inside each bar is budget already spent. */
export function FlightDeck({ flights, onPick }: { flights: Flight[]; onPick: (id: string) => void }) {
  const on = useMounted();
  const weeks = Array.from({ length: Math.floor(SPAN / 7) + 1 }, (_, i) => FROM + i * 7 - ((dayjs().day() + 6) % 7) + 7);
  return (
    <div className="mk-deck" role="group" aria-label="Campanhas ao longo do tempo">
      <div className="mk-axis">
        <span />
        <div>{weeks.filter((w) => w >= FROM && w <= TO).map((w) => <i key={w} style={{ left: `${pos(w)}%` }}>{dayjs().add(w, 'day').format('DD/MM')}</i>)}</div>
      </div>
      <div className="mk-rows">
        <div className="mk-today" style={{ left: `calc(200px + (100% - 200px) * ${pos(0) / 100})` }}><span>hoje</span></div>
        {flights.map((c, i) => {
          const ch = channel(c.channel);
          const burn = c.budget ? c.spent / c.budget : 0;
          return (
            <button key={c.id} className="mk-row" onClick={() => onPick(c.id)} aria-label={`${c.name}, ${ch.label}, ${Math.round(burn * 100)}% do orçamento gasto`}>
              <span className="mk-name"><i style={{ background: ch.color }} /><b>{c.name}</b></span>
              <span className="mk-track">
                <Tooltip title={`${ch.label} · ${brl(c.spent, true)} de ${brl(c.budget, true)}`}>
                  <span className="mk-bar" style={{ left: `${pos(Math.max(c.start, FROM))}%`, width: `${pos(Math.min(c.end, TO)) - pos(Math.max(c.start, FROM))}%`, background: `color-mix(in srgb, ${ch.color} 38%, transparent)`, borderColor: ch.color, transform: on ? 'scaleX(1)' : 'scaleX(0)', transitionDelay: `${i * 70}ms` }}>
                    <i style={{ width: `${burn * 100}%`, background: ch.color }} />
                  </span>
                </Tooltip>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
