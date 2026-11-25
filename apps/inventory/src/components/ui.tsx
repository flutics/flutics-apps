import type { CSSProperties, ReactNode } from 'react';
import { Button, Skeleton, Typography, theme } from 'antd';
import { ArrowLeftOutlined, InboxOutlined } from '@ant-design/icons';
import { Link } from '@flutics/sdk';
import type { Tone } from '../utils/labels';
import { initials } from '../utils/labels';
import { useBreakpoint } from '../hooks/useBreakpoint';

type Token = ReturnType<typeof theme.useToken>['token'];

export const tabular: CSSProperties = { fontVariantNumeric: 'tabular-nums', fontFeatureSettings: "'tnum'" };
export const mono = "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace";

export function isDarkToken(token: Token): boolean {
  const hex = token.colorBgContainer.replace('#', '');
  if (hex.length < 6) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

export function toneColors(token: Token, tone: Tone): { fg: string; bg: string; solid: string } {
  const dark = isDarkToken(token);
  const a = dark ? '29' : '14';
  switch (tone) {
    case 'danger':
      return { fg: dark ? '#F87171' : '#B91C1C', bg: `${token.colorError}${a}`, solid: token.colorError };
    case 'warning':
      return { fg: dark ? '#FBBF24' : '#B45309', bg: `${token.colorWarning}${a}`, solid: token.colorWarning };
    case 'success':
      return { fg: dark ? '#34D399' : '#047857', bg: `${token.colorSuccess}${a}`, solid: token.colorSuccess };
    case 'info':
      return { fg: dark ? '#93C5FD' : '#1D4ED8', bg: dark ? '#3B82F629' : '#3B82F614', solid: '#3B82F6' };
    case 'primary':
      return { fg: dark ? '#5EEAD4' : token.colorPrimary, bg: `${token.colorPrimary}${dark ? '33' : '14'}`, solid: token.colorPrimary };
    default:
      return { fg: token.colorTextSecondary, bg: token.colorFillTertiary, solid: token.colorTextTertiary };
  }
}

export function Pill({ tone = 'neutral', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  const { token } = theme.useToken();
  const c = toneColors(token, tone);
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '2px 9px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 500,
        lineHeight: '18px',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        background: c.bg,
        color: c.fg,
      }}
    >
      {dot && <span style={{ width: 6, height: 6, borderRadius: 99, background: c.solid, flexShrink: 0 }} />}
      {children}
    </span>
  );
}

export function Sku({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <span
      style={{
        fontFamily: mono,
        fontSize: 11.5,
        letterSpacing: '0.01em',
        color: token.colorTextSecondary,
        background: token.colorFillQuaternary,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 5,
        padding: '0 5px',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

export function Panel({
  title,
  extra,
  children,
  padded = true,
  style,
}: {
  title?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  padded?: boolean;
  style?: CSSProperties;
}) {
  const { token } = theme.useToken();
  return (
    <section
      style={{
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 14,
        boxShadow: isDarkToken(token) ? 'none' : '0 1px 2px rgba(16,24,40,0.04)',
        minWidth: 0,
        ...style,
      }}
    >
      {(title || extra) && (
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 18px',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            minHeight: 52,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div>
          {extra}
        </header>
      )}
      <div style={padded ? { padding: 18 } : undefined}>{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  extra,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  extra?: ReactNode;
  back?: { to: string; label: string };
}) {
  const { token } = theme.useToken();
  return (
    <div style={{ marginBottom: 20 }}>
      {back && (
        <Link to={back.to} className="inv-back" style={{ color: token.colorTextSecondary, fontSize: 13 }}>
          <ArrowLeftOutlined style={{ fontSize: 11, marginRight: 6 }} />
          {back.label}
        </Link>
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          marginTop: back ? 10 : 0,
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 280px' }}>
          {eyebrow && (
            <div style={{ fontSize: 12, fontWeight: 600, color: token.colorPrimary, letterSpacing: '0.04em', marginBottom: 4 }}>
              {eyebrow}
            </div>
          )}
          <h1 style={{ margin: 0, fontSize: 24, lineHeight: '32px', fontWeight: 650, letterSpacing: '-0.015em', color: token.colorText }}>
            {title}
          </h1>
          {subtitle && <div style={{ marginTop: 4, color: token.colorTextSecondary, fontSize: 13.5 }}>{subtitle}</div>}
        </div>
        {extra && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{extra}</div>}
      </div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone,
  icon,
  onClick,
  active,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  icon?: ReactNode;
  onClick?: () => void;
  active?: boolean;
}) {
  const { token } = theme.useToken();
  const compact = useBreakpoint(767);
  const c = toneColors(token, tone ?? 'neutral');
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={onClick ? 'inv-tile inv-tile-click' : 'inv-tile'}
      style={{
        all: onClick ? 'unset' : undefined,
        boxSizing: 'border-box',
        cursor: onClick ? 'pointer' : undefined,
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 2 : 6,
        padding: compact ? '10px 12px' : '14px 16px',
        minWidth: 0,
        background: token.colorBgContainer,
        border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
        borderRadius: 14,
        boxShadow: active ? `0 0 0 3px ${token.colorPrimary}22` : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12.5, color: token.colorTextSecondary, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
        {icon && !compact && (
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: 8,
              display: 'grid',
              placeItems: 'center',
              background: c.bg,
              color: tone ? c.fg : token.colorTextSecondary,
              fontSize: 13,
            }}
          >
            {icon}
          </span>
        )}
      </div>
      <div style={{ ...tabular, fontSize: compact ? 22 : 26, lineHeight: compact ? '28px' : '32px', fontWeight: 650, letterSpacing: '-0.02em', color: tone && tone !== 'neutral' ? c.fg : token.colorText }}>
        {value}
      </div>
      {hint && !compact && <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{hint}</div>}
    </Tag>
  );
}

export function StatGrid({ children, min = 180 }: { children: ReactNode; min?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`, gap: 10, marginBottom: 20 }}>
      {children}
    </div>
  );
}

/** Available vs minimum bar; the tick marks the minimum when there is headroom. */
export function Meter({ value, min, tone, width = '100%' }: { value: number; min: number; tone: Tone; width?: number | string }) {
  const { token } = theme.useToken();
  const c = toneColors(token, tone);
  const scale = Math.max(min * 1.6, value, 1);
  const pct = Math.max(0, Math.min(100, (value / scale) * 100));
  const minPct = min > 0 ? (min / scale) * 100 : null;
  return (
    <div style={{ position: 'relative', height: 6, width, borderRadius: 99, background: token.colorFillSecondary }} aria-hidden>
      <div style={{ position: 'absolute', inset: 0, width: `${pct}%`, minWidth: value > 0 ? 4 : 0, borderRadius: 99, background: c.solid }} />
      {minPct != null && (
        <div style={{ position: 'absolute', top: -3, bottom: -3, left: `calc(${minPct}% - 1px)`, width: 2, borderRadius: 2, background: token.colorTextTertiary }} />
      )}
    </div>
  );
}

export function Avatar({ name, size = 36, tone = 'primary' }: { name: string; size?: number; tone?: Tone }) {
  const { token } = theme.useToken();
  const c = toneColors(token, tone);
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: size > 40 ? 14 : 10,
        display: 'inline-grid',
        placeItems: 'center',
        flexShrink: 0,
        fontSize: size * 0.36,
        fontWeight: 650,
        background: c.bg,
        color: c.fg,
      }}
    >
      {initials(name)}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: { label: string; onClick: () => void; loading?: boolean };
}) {
  const { token } = theme.useToken();
  return (
    <div style={{ padding: '40px 24px', textAlign: 'center' }}>
      <div
        style={{
          width: 48,
          height: 48,
          margin: '0 auto 14px',
          borderRadius: 14,
          display: 'grid',
          placeItems: 'center',
          fontSize: 20,
          background: token.colorFillTertiary,
          color: token.colorTextSecondary,
        }}
      >
        {icon ?? <InboxOutlined />}
      </div>
      <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
      {description && (
        <Typography.Paragraph type="secondary" style={{ maxWidth: 380, margin: '6px auto 0', fontSize: 13 }}>
          {description}
        </Typography.Paragraph>
      )}
      {action && (
        <Button type="primary" onClick={action.onClick} loading={action.loading} style={{ marginTop: 16 }}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div>
      <Skeleton.Input active style={{ width: 220, height: 30, marginBottom: 20 }} />
      <StatGrid>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton.Button key={i} active block style={{ height: 96, borderRadius: 14 }} />
        ))}
      </StatGrid>
      <Panel>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Panel>
    </div>
  );
}

/** Label/value pair for detail summaries. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 550, overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  );
}

/** Compact list row used for mobile cards and side lists. */
export function RowCard({ children, onClick, active }: { children: ReactNode; onClick?: () => void; active?: boolean }) {
  const { token } = theme.useToken();
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={onClick ? 'inv-rowcard' : undefined}
      style={{
        padding: '12px 14px',
        borderRadius: 12,
        border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
        background: active ? `${token.colorPrimary}0f` : token.colorBgContainer,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      {children}
    </div>
  );
}
