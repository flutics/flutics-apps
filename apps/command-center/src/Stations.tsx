import { useMemo } from 'react';
import { Alert, Button, Skeleton } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { brl } from './format';
import {
  bottleneckKey, contactDetail, groupMissingPieces, mapStations, barScale,
  type MissingPieceRow, type Station, type StationRow,
} from './station-data';

function StationCard({ station, barMax, bottleneck, shortages }: { station: Station; barMax: number; bottleneck: boolean; shortages: number }) {
  const detail = contactDetail(station);
  const pct = station.count && barMax > 0 ? Math.min(100, Math.max(4, Math.round((station.count / barMax) * 100))) : 0;

  return (
    <li className={bottleneck ? 'cc-station cc-bottleneck' : 'cc-station'}>
      <div className="cc-stationbody">
        <span className="cc-stationlabel">
          {station.label}
          {bottleneck && <span className="cc-stationtag">Maior fila</span>}
        </span>
        {!station.visible ? (
          <span className="cc-note">Sem acesso</span>
        ) : (
          <>
            <strong>{station.count ?? '—'}</strong>
            {station.valueMinor != null && <span className="cc-note">{brl(station.valueMinor, true)}</span>}
            {detail && <span className="cc-stationdetail">{detail}</span>}
            {shortages > 0 && <span className="cc-stationshort"><WarningOutlined aria-hidden="true" /> {shortages} pedido{shortages === 1 ? '' : 's'} com peças em falta</span>}
            <span className="cc-stationbar" role="presentation" style={{ ['--cc-pct' as string]: `${pct}%` }} />
          </>
        )}
      </div>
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

  if (vol.loading && !stations.some((s) => s.visible)) return <Skeleton active />;

  return (
    <div className="cc-stack">
      {vol.error && (
        <Alert type="error" showIcon message="Não foi possível carregar as estações." action={<Button size="small" onClick={() => vol.refetch()}>Tentar de novo</Button>} />
      )}
      {!vol.error && (
        <section className="cc-frame" aria-label="Funil por estação">
          <div className="cc-fhead">
            <h2>Volume por estação</h2>
            {partialFunnel && <span className="cc-note">parcial</span>}
          </div>
          <ol className="cc-stations" aria-label="Estações do funil">
            {stations.map((s) => (
              <StationCard key={s.key} station={s} barMax={barMax} bottleneck={bottleneck === s.key} shortages={s.key === 'production' && !alerts.error ? shortageOrders.length : 0} />
            ))}
          </ol>
        </section>
      )}
      {!vol.error && (
        <section className="cc-frame" aria-label="Peças em falta">
          <h2>Peças em falta</h2>
          {!alertsOn ? (
            <p className="cc-note">Sem acesso</p>
          ) : alerts.loading && !shortageOrders.length ? (
            <Skeleton active paragraph={{ rows: 3 }} />
          ) : alerts.error ? (
            <Alert type="error" showIcon message="Não foi possível carregar as peças em falta." action={<Button size="small" onClick={() => alerts.refetch()}>Tentar de novo</Button>} />
          ) : !shortageOrders.length ? (
            <p>Nenhuma peça em falta.</p>
          ) : (
            <>
              <ol className="cc-shortlist">
                {shortageOrders.map((o) => (
                  <li key={o.orderId}>
                    <div className="cc-shorthead"><b>{o.orderNumber}</b> <span className="cc-note">{o.customer}</span></div>
                    <ul>
                      {o.items.map((it) => (
                        <li key={`${o.orderId}-${it.sku}`}>{it.sku} · {it.itemName}: <b>{it.shortQty}</b> {it.uom}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {alerts.rows.length >= 500 && <p className="cc-note">Exibindo as 500 primeiras linhas.</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}