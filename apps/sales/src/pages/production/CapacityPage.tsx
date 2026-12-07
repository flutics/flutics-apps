import { theme } from 'antd';
import { useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../../flutics-ui';
import { MetricStrip } from '../../components/MetricStrip';
import { EmptyState, PageHeader, Panel, queryFallback, toneColors, type Tone } from '../../components/ui';
import { tabularNums } from '../../utils/formatMoney';
import { formatQty } from '../../utils/labels';
import { dm } from './shared';
import { addDays, capacityGrid, mondayOf, todayIso, weekStarts, type CapacityRow } from './model';

const toneFor = (pct: number): Tone => (pct > 1 ? 'danger' : pct >= 0.85 ? 'warning' : pct >= 0.3 ? 'primary' : 'neutral');
const pctText = (p: number) => `${Math.round(p * 100)}%`;

export function CapacityPage() {
  const { token } = theme.useToken();
  const result = useQuery<CapacityRow>('production_capacity');
  useRefetchOnChange(result);
  const fallback = queryFallback(result, 'Capacidade');
  if (fallback) return fallback;
  const today = todayIso();
  const thisWeek = mondayOf(today);
  const WEEKS = weekStarts(addDays(today, -49), 12);
  const rows = capacityGrid(result.rows, WEEKS);
  if (!rows.length) return <EmptyState title="Sem recursos para mostrar" description="A capacidade aparece para produção, administração e diretoria." />;
  const cells = rows.flatMap((r) => r.cells);
  const over = cells.filter((c) => c.pct > 1);
  const busiest = rows.map((r) => ({ r, c: r.cells.find((c) => c.week === thisWeek)! })).reduce((a, b) => (b.c.pct > a.c.pct ? b : a));

  return (
    <>
      <PageHeader title="Capacidade" subtitle="Horas apontadas por semana contra o que cada recurso consegue entregar." />
      <MetricStrip
        items={[
          { label: 'Recurso mais cheio nesta semana', value: `${busiest.r.name} · ${pctText(busiest.c.pct)}`, emphasize: busiest.c.pct > 1 ? 'danger' : 'default' },
          { label: 'Semanas acima da capacidade', value: String(over.length), emphasize: over.length ? 'warning' : 'default' },
          { label: 'Horas apontadas', value: `${formatQty(Math.round(cells.reduce((s, c) => s + c.hours, 0)))} h` },
        ]}
      />
      <Panel style={{ marginTop: 16 }} padded={false}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 900, borderCollapse: 'separate', borderSpacing: 4, padding: 8, boxSizing: 'border-box' }}>
            <caption style={{ position: 'absolute', left: -9999 }}>Carga por recurso e semana</caption>
            <thead>
              <tr>
                <th scope="col" style={{ textAlign: 'left', fontWeight: 500, fontSize: 12, color: token.colorTextSecondary, padding: '4px 8px' }}>Recurso</th>
                {WEEKS.map((w) => (
                  <th key={w} scope="col" style={{ fontWeight: w === thisWeek ? 600 : 500, fontSize: 12, color: w === thisWeek ? token.colorText : token.colorTextSecondary, padding: '4px 0', textAlign: 'center' }}>
                    {dm(w)}{w === thisWeek ? ' · hoje' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 600, padding: '0 8px', whiteSpace: 'nowrap' }}>
                    {r.name}
                    <div style={{ fontSize: 12, fontWeight: 400, color: token.colorTextTertiary }}>{r.weekly_hours} h por semana</div>
                  </th>
                  {r.cells.map((c) => {
                    const t = toneColors(token, toneFor(c.pct));
                    return (
                      <td key={c.week} title={`${r.name}, semana de ${dm(c.week)}: ${c.hours.toFixed(0)} de ${c.capacity} h`} style={{ background: t.bg, color: t.fg, borderRadius: token.borderRadius, textAlign: 'center', height: 56, ...tabularNums }}>
                        <div style={{ fontWeight: 600 }}>{pctText(c.pct)}</div>
                        <div style={{ fontSize: 11, opacity: 0.85 }}>{c.hours.toFixed(0)} h</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', padding: '4px 16px 14px', fontSize: 12, color: token.colorTextSecondary }}>
          {([['neutral', 'Menos de 30%'], ['primary', '30% a 85%'], ['warning', '85% a 100%'], ['danger', 'Acima de 100%']] as const).map(([t, label]) => (
            <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: toneColors(token, t).bg, border: `1px solid ${toneColors(token, t).solid}` }} />{label}</span>
          ))}
        </div>
      </Panel>
      <p style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 12 }}>Mostra as horas já apontadas nas ordens. Horas planejadas por produto dependem de roteiros, que ainda não existem (ver docs/production-plan.md).</p>
    </>
  );
}
