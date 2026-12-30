import { t } from '../../i18n';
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
  const fallback = queryFallback(result, t('Capacity'));
  if (fallback) return fallback;
  const today = todayIso();
  const thisWeek = mondayOf(today);
  const WEEKS = weekStarts(addDays(today, -49), 12);
  const rows = capacityGrid(result.rows, WEEKS);
  if (!rows.length) return <EmptyState title={t('No features to show')} description={t('The capacity appears for production, administration and management.')} />;
  const cells = rows.flatMap((r) => r.cells);
  const over = cells.filter((c) => c.pct > 1);
  const busiest = rows.map((r) => ({ r, c: r.cells.find((c) => c.week === thisWeek)! })).reduce((a, b) => (b.c.pct > a.c.pct ? b : a));

  return (
    <>
      <PageHeader title={t('Capacity')} subtitle={t('Logged hours per week against what each resource can deliver.')} />
      <MetricStrip
        items={[
          { label: t('Busiest resource this week'), value: `${busiest.r.name} · ${pctText(busiest.c.pct)}`, emphasize: busiest.c.pct > 1 ? 'danger' : 'default' },
          { label: t('Weeks over capacity'), value: String(over.length), emphasize: over.length ? 'warning' : 'default' },
          { label: t('Logged hours'), value: `${formatQty(Math.round(cells.reduce((s, c) => s + c.hours, 0)))} h` },
        ]}
      />
      <Panel style={{ marginTop: 16 }} padded={false}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 900, borderCollapse: 'separate', borderSpacing: 4, padding: 8, boxSizing: 'border-box' }}>
            <caption style={{ position: 'absolute', left: -9999 }}>{t('Load per resource and week')}</caption>
            <thead>
              <tr>
                <th scope="col" style={{ textAlign: 'left', fontWeight: 500, fontSize: 12, color: token.colorTextSecondary, padding: '4px 8px' }}>{t('Resource')}</th>
                {WEEKS.map((w) => (
                  <th key={w} scope="col" style={{ fontWeight: w === thisWeek ? 600 : 500, fontSize: 12, color: w === thisWeek ? token.colorText : token.colorTextSecondary, padding: '4px 0', textAlign: 'center' }}>
                    {dm(w)}{w === thisWeek ? t(' · today') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 600, padding: '0 8px', whiteSpace: 'nowrap' }}>
                    {r.name}
                    <div style={{ fontSize: 12, fontWeight: 400, color: token.colorTextTertiary }}>{t('{{n}} h per week', { n: r.weekly_hours })}</div>
                  </th>
                  {r.cells.map((c) => {
                    const tone = toneColors(token, toneFor(c.pct));
                    return (
                      <td key={c.week} title={t('{{name}}, week of {{week}}: {{hours}} of {{capacity}} h', { name: r.name, week: dm(c.week), hours: c.hours.toFixed(0), capacity: c.capacity })} style={{ background: tone.bg, color: tone.fg, borderRadius: token.borderRadius, textAlign: 'center', height: 56, ...tabularNums }}>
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
          {([['neutral', t('Less than 30%')], ['primary', '30% a 85%'], ['warning', '85% a 100%'], ['danger', t('Above 100%')]] as const).map(([t, label]) => (
            <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: toneColors(token, t).bg, border: `1px solid ${toneColors(token, t).solid}` }} />{label}</span>
          ))}
        </div>
      </Panel>
      <p style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 12 }}>{t('Shows the times already indicated in the orders. Planned hours per product depend on scripts, which do not yet exist (see docs/production-plan.md).')}</p>
    </>
  );
}
