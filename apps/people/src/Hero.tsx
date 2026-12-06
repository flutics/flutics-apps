import { Tooltip } from 'antd';
import dayjs from 'dayjs';
import { monthShort } from './kit/workspace';
import { weeksFrom, worstWeek, type Coverage as Row } from './model';

/** Absence per department and week. Cell tint is the share of the team out; a mark flags 25% or more. */
export function Coverage({ rows: COVERAGE }: { rows: Row[] }) {
  const thisWeek = dayjs().startOf('week');
  const WEEKS = weeksFrom();
  const worst = worstWeek(COVERAGE, WEEKS);
  return (
    <div>
      <p className="hr-insight">
        {worst
          ? <>Menor cobertura prevista: <b>{worst.dept}</b>, semana de <b>{worst.week.format('DD/MM')}</b>, com {worst.out} de {worst.total} pessoas fora ({100 - worst.pct}% presentes).</>
          : 'Nenhuma ausência aprovada nas próximas semanas.'}
      </p>
      <div className="hr-scroll">
        <div className="hr-cov" style={{ gridTemplateColumns: `100px repeat(${WEEKS.length}, minmax(0, 1fr))` }} role="table" aria-label="Ausências por departamento e semana">
          <span />
          {WEEKS.map((w, i) => <span key={i} className="hr-m" role="columnheader">{w.isSame(thisWeek, 'day') ? <b className="hr-today">hoje</b> : w.date() <= 7 ? monthShort(w) : ''}</span>)}
          {COVERAGE.map((r) => (
            <div key={r.dept} className="hr-r" role="row">
              <span className="hr-d" role="rowheader">{r.dept}</span>
              {r.cells.map((c, i) => {
                return (
                  <Tooltip key={i} title={`${r.dept} · semana de ${WEEKS[i].format('DD/MM')}: ${c.out} de ${r.total} fora (${c.pct}%)`}>
                    <span role="cell" tabIndex={0} aria-label={`${r.dept}, semana de ${WEEKS[i].format('DD/MM')}, ${c.pct}% fora`}
                      className={`hr-c${c.pct >= 25 ? ' hr-hi' : ''}`}
                      style={{ background: c.out ? `color-mix(in srgb, #B7A8FF ${Math.min(100, 25 + c.pct * 2.6)}%, transparent)` : undefined, animationDelay: `${i * 18}ms` }}>
                      {c.pct >= 25 ? '!' : ''}
                    </span>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
