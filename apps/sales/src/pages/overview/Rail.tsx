import { theme } from 'antd';
import { STAGES, type StageKey, type StageState } from './model';

/** Six-segment lifecycle bar. `value` is the share (0..1) of lines past each stage, or a per-line state. */
export function Rail({ value, compact = false }: { value: Record<StageKey, number | StageState>; compact?: boolean }) {
  const { token } = theme.useToken();
  const h = compact ? 6 : 8;
  return (
    <div role="img" aria-label={STAGES.map((s) => `${s.label}: ${describe(value[s.key])}`).join(', ')} style={{ display: 'grid', gridTemplateColumns: `repeat(${STAGES.length}, 1fr)`, gap: 3, minWidth: compact ? 150 : 220 }}>
      {STAGES.map((s) => {
        const v = value[s.key];
        const share = v === 'done' ? 1 : v === 'pending' ? 0 : v === 'skipped' ? 1 : v;
        const skipped = v === 'skipped';
        return (
          <div key={s.key} title={`${s.label}: ${describe(v)}`} style={{ height: h, borderRadius: h, overflow: 'hidden', background: skipped ? 'transparent' : token.colorFillSecondary, border: skipped ? `1px dashed ${token.colorBorder}` : 'none', boxSizing: 'border-box' }}>
            {!skipped && <div style={{ width: `${share * 100}%`, height: '100%', background: share === 1 && s.key === 'delivered' ? token.colorSuccess : token.colorPrimary }} />}
          </div>
        );
      })}
    </div>
  );
}

function describe(v: number | StageState): string {
  if (v === 'done') return 'concluído';
  if (v === 'pending') return 'pendente';
  if (v === 'skipped') return 'não se aplica';
  return `${Math.round(v * 100)}% dos itens`;
}
