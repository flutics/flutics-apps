import { theme } from 'antd';
import { MetricStrip } from '../../components/MetricStrip';
import { PageHeader, Panel, toneColors, type Tone } from '../../components/ui';
import { tabularNums } from '../../utils/formatMoney';
import { formatQty } from '../../utils/labels';
import { DEMO_WORK_ORDERS, TODAY } from './demo';
import { dm } from './shared';
import { addDays, mondayOf, weekStarts, weeklyLoad } from './model';

const WEEKS = weekStarts(addDays(TODAY, -14), 8);
const toneFor = (pct: number): Tone => (pct > 1 ? 'danger' : pct >= 0.85 ? 'warning' : pct >= 0.3 ? 'primary' : 'neutral');
const pctText = (p: number) => `${Math.round(p * 100)}%`;

export function CapacityPage() {
  const { token } = theme.useToken();
  const rows = weeklyLoad(DEMO_WORK_ORDERS, WEEKS);
  const cells = rows.flatMap((r) => r.cells);
  const over = cells.filter((c) => c.pct > 1 && c.week >= mondayOf(TODAY));
  const thisWeek = rows.map((r) => ({ r: r.resource, c: r.cells.find((c) => c.week === mondayOf(TODAY))! }));
  const busiest = thisWeek.reduce((a, b) => (b.c.pct > a.c.pct ? b : a));

  return (
    <>
      <PageHeader title="Capacidade" subtitle="Horas planejadas por semana contra o que cada etapa consegue entregar." />
      <MetricStrip
        items={[
          { label: 'Etapa mais cheia nesta semana', value: `${busiest.r.label} · ${pctText(busiest.c.pct)}`, emphasize: busiest.c.pct > 1 ? 'danger' : 'default' },
          { label: 'Semanas acima da capacidade', value: String(over.length), emphasize: over.length ? 'warning' : 'default' },
          { label: 'Horas planejadas', value: `${formatQty(Math.round(cells.reduce((s, c) => s + c.hours, 0)))} h` },
        ]}
      />
      <Panel style={{ marginTop: 16 }} padded={false}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 760, borderCollapse: 'separate', borderSpacing: 4, padding: 8, boxSizing: 'border-box' }}>
            <caption style={{ position: 'absolute', left: -9999 }}>Carga por etapa e semana</caption>
            <thead>
              <tr>
                <th scope="col" style={{ textAlign: 'left', fontWeight: 500, fontSize: 12, color: token.colorTextSecondary, padding: '4px 8px' }}>Etapa</th>
                {WEEKS.map((w) => (
                  <th key={w} scope="col" style={{ fontWeight: w === mondayOf(TODAY) ? 600 : 500, fontSize: 12, color: w === mondayOf(TODAY) ? token.colorText : token.colorTextSecondary, padding: '4px 0', textAlign: 'center' }}>
                    {dm(w)}{w === mondayOf(TODAY) ? ' · hoje' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ resource, cells: cs }) => (
                <tr key={resource.key}>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 600, padding: '0 8px', whiteSpace: 'nowrap' }}>
                    {resource.label}
                    <div style={{ fontSize: 12, fontWeight: 400, color: token.colorTextTertiary }}>{resource.weekly_hours} h por semana</div>
                  </th>
                  {cs.map((c) => {
                    const t = toneColors(token, toneFor(c.pct));
                    return (
                      <td key={c.week} title={`${resource.label}, semana de ${dm(c.week)}: ${c.hours.toFixed(0)} de ${c.capacity} h`} style={{ background: t.bg, color: t.fg, borderRadius: token.borderRadius, textAlign: 'center', height: 56, ...tabularNums }}>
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
      <p style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 12 }}>As horas de cada ordem são espalhadas pelos dias entre início e entrega (datas reais nas concluídas). Dados de exemplo.</p>
    </>
  );
}
