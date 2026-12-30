// Dependency-free SVG/CSS charts. Motion is CSS-only and disabled by prefers-reduced-motion (see css.ts).
import { useEffect, useState, type ReactNode } from 'react';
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

export function Metric({ label, value, format = (n: number) => num(n) }: {
  label: string; value: number; format?: (n: number) => string;
}) {
  const v = useCountUp(value);
  return (
    <div className="k-metric">
      <span className="k-m-l">{label}</span>
      <b className="k-m-v">{format(v)}</b>
    </div>
  );
}