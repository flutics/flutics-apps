import type { CSSProperties } from 'react';

export const tabular: CSSProperties = { fontVariantNumeric: 'tabular-nums', fontFeatureSettings: "'tnum'" };
export const mono = "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace";

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}