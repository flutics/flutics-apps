import { useMemo, useRef } from 'react';
import { t } from './i18n';
import { Alert, Button, Skeleton } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { brl } from './format';
import {
  STATION_PHASES, bottleneckKey, contactDetail, groupMissingPieces, mapStations, barScale,
  type MissingPieceRow, type Station, type StationRow,
} from './station-data';

function StationCard({
  station,
  barMax,
  bottleneck,
  shortageBtn,
}: {
  station: Station;
  barMax: number;
  bottleneck: boolean;
  shortageBtn?: { count: number; onClick: () => void };
}) {
  const detail = contactDetail(station);
  const pct = station.count && barMax > 0 ? Math.min(100, Math.max(4, Math.round((station.count / barMax) * 100))) : 0;
  const delivered = station.key === 'delivered';

  return (
    <li className={`cc-station${bottleneck ? ' cc-bottleneck' : ''}${delivered ? ' cc-station-delivered' : ''}`}>
      <article className="cc-stationbody">
        <div className="cc-stationrow cc-stationrow-label">
          <span className="cc-stationlabel">
            {station.label}
            {bottleneck && <span className="cc-stationtag">{t('Longest queue')}</span>}
          </span>
        </div>
        {delivered && <p className="cc-stationnote cc-station-acum">{t('Running total')}</p>}
        {!station.visible ? (
          <span className="cc-note">{t('No access')}</span>
        ) : (
          <>
            <div className="cc-stationrow">
              <span className="cc-stationmetric">{t('In queue')}</span>
              <strong className="cc-stationcount">{station.count ?? '—'}</strong>
            </div>
            <div className="cc-stationrow">
              <span className="cc-stationmetric">{t('Value')}</span>
              <span className="cc-stationvalue">{station.valueMinor != null ? brl(station.valueMinor, true) : '—'}</span>
            </div>
            {detail && <p className="cc-stationdetail">{detail}</p>}
            {shortageBtn && shortageBtn.count > 0 && (
              <button type="button" className="cc-shortpill" onClick={shortageBtn.onClick}>
                <WarningOutlined aria-hidden="true" />
                {shortageBtn.count === 1 ? t('{{n}} order with missing parts', { n: shortageBtn.count }) : t('{{n}} orders with missing parts', { n: shortageBtn.count })}
              </button>
            )}
            {!delivered && <span className="cc-stationbar" role="presentation" style={{ ['--cc-pct' as string]: `${pct}%` }} />}
          </>
        )}
      </article>
    </li>
  );
}

export function Stations() {
  const vol = useQuery<StationRow>('station_volume');
  const stations = useMemo(() => mapStations(vol.rows), [vol.rows]);
  const production = stations.find((s) => s.key === 'production');
  const alertsOn = production?.alertsVisible === true;
  const alerts = useQuery<MissingPieceRow>('missing_pieces_alerts', {}, { enabled: alertsOn });
  const shortageOrders = useMemo(() => groupMissingPieces(alerts.rows), [alerts.rows]);
  const bottleneck = bottleneckKey(stations);
  const barMax = barScale(stations);
  const partialFunnel = stations.some((s) => !s.visible);
  const shortagesRef = useRef<HTMLElement>(null);
  const focusShortages = () => {
    shortagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    shortagesRef.current?.focus();
  };

  if (vol.loading && !stations.some((s) => s.visible)) return <Skeleton active />;

  const byKey = new Map(stations.map((s) => [s.key, s]));

  return (
    <div className="cc-stack">
      {vol.error && (
        <Alert type="error" showIcon message={t('Could not load the stations.')} action={<Button size="small" onClick={() => vol.refetch()}>{t('Retry')}</Button>} />
      )}
      {!vol.error && (
        <section className="cc-frame" aria-label={t('Funnel by station')}>
          <div className="cc-fhead">
            <h2>{t('Volume by station')}</h2>
            {partialFunnel && <span className="cc-note">{t('partial')}</span>}
          </div>
          <p className="cc-note">{t('Independent queues by phase — not conversion between stages.')}</p>
          <div className="cc-stationphases">
            {STATION_PHASES.map((phase) => (
              <section key={phase.title} className={phase.tail ? 'cc-stationphase cc-stationphase-tail' : 'cc-stationphase'} aria-label={phase.title}>
                <h3 className="cc-stationphasetitle">{phase.title}</h3>
                <ol className="cc-stations" aria-label={t('Stations: {{phase}}', { phase: phase.title })}>
                  {phase.keys.map((key) => {
                    const s = byKey.get(key)!;
                    return (
                      <StationCard
                        key={key}
                        station={s}
                        barMax={barMax}
                        bottleneck={bottleneck === key}
                        shortageBtn={key === 'production' && !alerts.error ? { count: shortageOrders.length, onClick: focusShortages } : undefined}
                      />
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        </section>
      )}
      {!vol.error && (
        <section
          ref={shortagesRef}
          tabIndex={-1}
          className="cc-frame cc-shortages"
          id="cc-shortages"
          aria-label={t('Missing parts')}
        >
          <h2>{t('Missing parts')}</h2>
          {!alertsOn ? (
            <p className="cc-note">{t('No access')}</p>
          ) : alerts.loading && !shortageOrders.length ? (
            <Skeleton active paragraph={{ rows: 3 }} />
          ) : alerts.error ? (
            <Alert type="error" showIcon message={t('Could not load the missing parts.')} action={<Button size="small" onClick={() => alerts.refetch()}>{t('Retry')}</Button>} />
          ) : !shortageOrders.length ? (
            <p>{t('No missing parts.')}</p>
          ) : (
            <>
              <ol className="cc-shortlist">
                {shortageOrders.map((o) => (
                  <li key={o.orderId}>
                    <div className="cc-shorthead">
                      <b>{o.orderNumber}</b>
                      <span className="cc-note">{o.customer}</span>
                      <span className="cc-shortmeta">{o.items.length === 1 ? t('{{n}} item', { n: o.items.length }) : t('{{n}} items', { n: o.items.length })}</span>
                    </div>
                    <ul className="cc-shortitems">
                      {o.items.map((it) => (
                        <li key={`${o.orderId}-${it.sku}`}>
                          <span className="cc-shortsku">{it.sku}</span>
                          <span className="cc-shortname">{it.itemName}</span>
                          <span className="cc-shortqty">
                            <b>{it.shortQty}</b> {it.uom}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {alerts.rows.length >= 500 && <p className="cc-note">{t('Showing the first 500 rows.')}</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}
