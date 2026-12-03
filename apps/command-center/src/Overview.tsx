import { useState, type CSSProperties } from 'react';
import { Drawer, Segmented } from 'antd';
import { alertText, defaultSelection, describe, getOverview, updatedText, worstFirst, type Slug, type Subsystem } from './data';
import { Orbit } from './Orbit';
import { StatusText } from './status';

function Detail({ item }: { item: Subsystem }) {
  return (
    <div className="cc-detail" style={{ '--cc-id': item.color } as CSSProperties}>
      <header>
        <span className="cc-identity" aria-hidden="true" />
        <div>
          <h2>{item.label}</h2>
          <p>{updatedText(item.updatedMin)}</p>
        </div>
        <strong>{item.score ?? '—'}</strong>
      </header>
      {item.score === null ? (
        <p className="cc-note">Aplicativo não instalado neste espaço de trabalho.</p>
      ) : (
        <>
          <div className="cc-detailstate">
            <StatusText status={item.status} />
            <span>{alertText(item.alerts)}</span>
          </div>
          <div className="cc-blank cc-blank-kpis" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="cc-blank cc-blank-chart" aria-hidden="true"><i /></div>
        </>
      )}
    </div>
  );
}

function Cards({ data }: { data: ReturnType<typeof getOverview> }) {
  const [order, setOrder] = useState<'severity' | 'flow'>('severity');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Slug>(() => defaultSelection(data.subsystems));
  const { summary } = data;
  const items = order === 'severity' ? worstFirst(data.subsystems) : data.subsystems;
  const item = data.subsystems.find((s) => s.slug === selected)!;

  return (
    <>
      <section className="cc-summary" aria-label="Saúde da empresa">
        <strong>{summary.index ?? '—'}</strong>
        <div>
          <StatusText status={summary.band} />
          <span>
            Saúde da empresa, {summary.known} de {summary.total} fontes
            {summary.partial ? ' (parcial)' : ''}
          </span>
        </div>
        <div className="cc-summarycrit">
          <b>{summary.critical}</b>
          <span>críticos</span>
        </div>
      </section>
      <Segmented
        block
        value={order}
        onChange={setOrder}
        options={[{ label: 'Gravidade', value: 'severity' }, { label: 'Fluxo', value: 'flow' }]}
      />
      <ul className="cc-cards">
        {items.map((s) => (
          <li key={s.slug}>
            <button
              type="button"
              className={s.score === null ? 'cc-card cc-off' : 'cc-card'}
              style={{ '--cc-id': s.color } as CSSProperties}
              aria-label={describe(s)}
              onClick={() => { setSelected(s.slug); setOpen(true); }}
            >
              <span className="cc-cardname">{s.label}</span>
              <span className="cc-cardscore">{s.score ?? '—'}</span>
              <StatusText status={s.status} />
              {s.alerts > 0 && <span className="cc-cardalerts">{alertText(s.alerts)}</span>}
              <span className="cc-cardtime">{updatedText(s.updatedMin)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Drawer rootClassName="cc-sheet" placement="bottom" height="90%" open={open} onClose={() => setOpen(false)} title="Detalhes">
        <Detail item={item} />
      </Drawer>
    </>
  );
}

function Stage({ data }: { data: ReturnType<typeof getOverview> }) {
  const [selected, setSelected] = useState<Slug>(() => defaultSelection(data.subsystems));
  return (
    <div className="cc-split">
      <Orbit data={data} selected={selected} onSelect={setSelected} />
      <aside className="cc-panel" aria-live="polite">
        <Detail item={data.subsystems.find((s) => s.slug === selected)!} />
      </aside>
    </div>
  );
}

export function Overview({ phone }: { phone: boolean }) {
  const data = getOverview();
  return phone ? <Cards data={data} /> : <Stage data={data} />;
}
