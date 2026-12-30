// Dependency-free SVG/CSS charts. Motion is CSS-only and disabled by prefers-reduced-motion (see css.ts).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { t } from '../i18n';
import { currentLocale } from '../flutics-ui';

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts from 0 to `to` with an ease-out curve; jumps straight to the value when motion is reduced. */
export function useCountUp(to: number, ms = 900) {
  const [v, setV] = useState(reducedMotion() ? to : 0);
  useEffect(() => {
    if (reducedMotion()) { setV(to); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}

/** Flips to true on the next frame so CSS transitions run from the initial state. */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(id); }, []);
  return m;
}

export const brl = (minor: number, compact = false) =>
  new Intl.NumberFormat(currentLocale(), { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' }).format(minor / 100);
export const num = (n: number, d = 0) => new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
export const pct = (n: number, d = 0) => `${num(n, d)}%`;

function smooth(pts: [number, number][], floor = Infinity) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${Math.min(floor, p1[1] + (p2[1] - p0[1]) / 6)} ${p2[0] - (p3[0] - p1[0]) / 6},${Math.min(floor, p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

type SparkProps = { data: number[]; color?: string; w?: number; h?: number };
/** Needs two points to draw a line; empty or single-point data (still loading) renders nothing. */
export const Spark = (props: SparkProps) => (props.data.length > 1 ? <SparkLine {...props} /> : null);
function SparkLine({ data, color = 'currentColor', w = 96, h = 30 }: SparkProps) {
  const { line, area } = useMemo(() => {
    const lo = Math.min(...data), hi = Math.max(...data), r = hi - lo || 1;
    const pts = data.map((v, i): [number, number] => [(i / (data.length - 1)) * w, h - 3 - ((v - lo) / r) * (h - 6)]);
    const l = smooth(pts);
    return { line: l, area: `${l} L${w},${h} L0,${h} Z` };
  }, [data, w, h]);
  return (
    <svg className="k-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ color }}>
      <path d={area} fill="currentColor" opacity="0.12" />
      <path className="k-draw" d={line} pathLength={1} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export interface Series { name: string; color: string; data: number[] }

type AreaProps = { labels: string[]; series: Series[]; height?: number; format?: (n: number) => string; label: string };
export const AreaChart = (props: AreaProps) => (props.labels.length > 1 ? <AreaLines {...props} /> : <p className="k-muted">{t('No data for the period.')}</p>);
function AreaLines({ labels, series, height = 220, format = (n: number) => num(n), label }: AreaProps) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const max = useMemo(() => {
    const m = Math.max(...series.flatMap((s) => s.data), 1);
    const mag = Math.pow(10, Math.floor(Math.log10(m)));
    return Math.ceil((m * 1.05) / (mag / 2)) * (mag / 2);
  }, [series]);
  const n = labels.length;
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (v: number) => height - 6 - (v / max) * (height - 18);
  const step = Math.ceil(n / 7);
  return (
    <figure className="k-chart" aria-label={label}>
      <div
        className="k-plot"
        style={{ height }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <div key={f} className="k-grid" style={{ bottom: `${(6 + f * (height - 18)) / height * 100}%` }}><span>{format(max * f)}</span></div>
        ))}
        <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            {series.map((s, i) => (
              <linearGradient key={s.name} id={`k-g${i}-${label.length}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={s.color} stopOpacity="0.34" /><stop offset="1" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          <g className="k-reveal">
            {series.map((s, i) => {
              const pts = s.data.map((v, j): [number, number] => [x(j), y(v)]);
              const l = smooth(pts, height - 6);
              return (
                <g key={s.name}>
                  <path d={`${l} L${W},${height} L0,${height} Z`} fill={`url(#k-g${i}-${label.length})`} />
                  <path d={l} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
          </g>
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={height} className="k-cross" vectorEffect="non-scaling-stroke" />}
        </svg>
        {hover !== null && series.map((s) => (
          <i key={s.name} className="k-dot" style={{ left: `${(hover / (n - 1)) * 100}%`, top: y(s.data[hover]), background: s.color }} />
        ))}
        {hover !== null && (
          <div className="k-tip" style={{ left: `${(hover / (n - 1)) * 100}%` }} data-flip={hover > n * 0.6 ? '1' : undefined}>
            <b>{labels[hover]}</b>
            {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}<em>{format(s.data[hover])}</em></span>)}
          </div>
        )}
      </div>
      <div className="k-xaxis">{labels.map((l, i) => (i % step === 0 ? <span key={i} style={{ left: `${(i / (n - 1)) * 100}%` }}>{l}</span> : null))}</div>
      {series.length > 1 && <figcaption className="k-legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</figcaption>}
    </figure>
  );
}

export function Ring({ value, max = 100, size = 76, color, label, sub }: { value: number; max?: number; size?: number; color: string; label?: ReactNode; sub?: string }) {
  const on = useMounted();
  const p = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="k-ring" style={{ width: size, height: size, color }} role="img" aria-label={`${sub ?? ''} ${Math.round(p * 100)}%`.trim()}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" className="k-ring-bg" pathLength={100} />
        <circle cx="18" cy="18" r="15.5" className="k-ring-fg" pathLength={100} strokeDasharray="100" strokeDashoffset={on ? 100 - p * 100 : 100} />
      </svg>
      <span>{label ?? `${Math.round(p * 100)}%`}</span>
    </div>
  );
}

export function HBars({ rows, format = (n: number) => num(n) }: { rows: { label: string; value: number; color?: string; note?: string }[]; format?: (n: number) => string }) {
  const on = useMounted();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="k-hbars">
      {rows.map((r, i) => (
        <li key={r.label}>
          <span className="k-hb-l">{r.label}{r.note && <small>{r.note}</small>}</span>
          <span className="k-hb-t"><i style={{ width: on ? `${(r.value / max) * 100}%` : 0, background: r.color, transitionDelay: `${i * 60}ms` }} /></span>
          <b>{format(r.value)}</b>
        </li>
      ))}
    </ul>
  );
}

export function Heat({ rows, cols, format = (n: number) => num(n) }: { rows: { label: string; cells: number[] }[]; cols: string[]; format?: (n: number) => string }) {
  const max = Math.max(...rows.flatMap((r) => r.cells), 1);
  return (
    <div className="k-heat" style={{ gridTemplateColumns: `minmax(72px, auto) repeat(${cols.length}, minmax(0, 1fr))` }} role="table">
      <span />
      {cols.map((c) => <span key={c} className="k-heat-h">{c}</span>)}
      {rows.map((r) => (
        <div key={r.label} className="k-heat-row" role="row">
          <span className="k-heat-l">{r.label}</span>
          {r.cells.map((v, i) => (
            <span key={i} className="k-heat-c" title={`${r.label} · ${cols[i]}: ${format(v)}`}
              style={{ background: `color-mix(in srgb, var(--k-accent) ${Math.round((v / max) * 100)}%, transparent)`, color: v / max > 0.55 ? '#fff' : 'inherit' }}>
              {format(v)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const on = useMounted();
  const top = steps[0]?.value ?? 0;
  return (
    <ol className="k-funnel">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="k-fn-bar" style={{ width: on ? `${top > 0 ? Math.max(8, (s.value / top) * 100) : 8}%` : '8%', transitionDelay: `${i * 90}ms`, opacity: 1 - i * 0.12 }}>
            <b>{num(s.value)}</b>
          </div>
          <span>{s.label}{i > 0 && <small>{t('{{pct}} of the previous stage', { pct: pct(steps[i - 1].value ? (s.value / steps[i - 1].value) * 100 : 0, 1) })}</small>}</span>
        </li>
      ))}
    </ol>
  );
}

export function Metric({ label, value, format = (n: number) => num(n), delta, goodWhenUp = true, spark, color }: {
  label: string; value: number; format?: (n: number) => string; delta?: number; goodWhenUp?: boolean; spark?: number[]; color?: string;
}) {
  const v = useCountUp(value);
  const good = delta === undefined ? undefined : goodWhenUp ? delta >= 0 : delta <= 0;
  return (
    <div className="k-metric">
      <span className="k-m-l">{label}</span>
      <b className="k-m-v">{format(v)}</b>
      <span className="k-m-f">
        {delta !== undefined && <em className={good ? 'k-up' : 'k-down'}>{delta >= 0 ? '▲' : '▼'} {pct(Math.abs(delta), 1)}</em>}
        {spark && <Spark data={spark} color={color ?? 'var(--k-accent)'} />}
      </span>
    </div>
  );
}
