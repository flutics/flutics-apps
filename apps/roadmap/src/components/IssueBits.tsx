import { theme } from 'antd';
import { HolderOutlined, WarningFilled } from '@ant-design/icons';
import { navigateApp } from '@flutics/sdk';
import type { IssuePriority, IssueRow, IssueStatus } from '../data/model';
import { Avatar, Pill, toneColors } from '../flutics-ui';
import { AREA, PRIORITY, STATUS } from '../utils/labels';

/** Linear-style priority glyph: three bars, filled by level; urgent is a filled warning. */
export function PriorityIcon({ priority }: { priority: IssuePriority }) {
  const { token } = theme.useToken();
  const { tone, label } = PRIORITY[priority];
  const c = toneColors(token, tone);
  if (priority === 'urgent') return <WarningFilled aria-label={label} title={label} style={{ color: token.colorError, fontSize: 14 }} />;
  const filled = priority === 'high' ? 3 : priority === 'medium' ? 2 : priority === 'low' ? 1 : 0;
  return (
    <span role="img" aria-label={label} title={label} style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 2, height: 14 }}>
      {[6, 9, 12].map((h, i) => (
        <span key={i} style={{ width: 3, height: h, borderRadius: 1, background: i < filled ? c.solid : token.colorFillSecondary }} />
      ))}
    </span>
  );
}

export function StatusDot({ status }: { status: IssueStatus }) {
  const { token } = theme.useToken();
  const c = toneColors(token, STATUS[status].tone);
  const done = status === 'done';
  return (
    <span
      role="img"
      aria-label={STATUS[status].label}
      title={STATUS[status].label}
      style={{ width: 12, height: 12, borderRadius: 99, flexShrink: 0, border: `2px solid ${c.solid}`, background: done ? c.solid : 'transparent', display: 'inline-block' }}
    />
  );
}

export function IssueCard({ issue, draggable }: { issue: IssueRow; draggable?: boolean }) {
  const { token } = theme.useToken();
  return (
    <button
      type="button"
      onClick={() => navigateApp(`/issue/${issue.issue_key}`)}
      className="inv-rowcard"
      style={{ font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'block', width: '100%', padding: '10px 12px', borderRadius: 10, border: `1px solid ${token.colorBorderSecondary}`, background: token.colorBgContainer }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        {draggable && (
          // Touch drags start here only. The negative margin widens the touch area without moving anything.
          <span data-drag-handle aria-hidden title="Arrastar" onClick={(e) => e.stopPropagation()} style={{ display: 'inline-flex', cursor: 'grab', touchAction: 'none', color: token.colorTextTertiary, padding: 10, margin: -10, marginRight: -8 }}>
            <HolderOutlined />
          </span>
        )}
        <PriorityIcon priority={issue.priority} />
        <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12, color: token.colorTextSecondary, fontWeight: 600 }}>{issue.issue_key}</span>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {issue.estimate != null && <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{issue.estimate} pt</span>}
          {issue.owner_name && <Avatar name={issue.owner_name} size={22} tone="neutral" />}
        </span>
      </div>
      <div style={{ fontSize: 13.5, fontWeight: 550, lineHeight: 1.35, marginBottom: 8 }}>{issue.title}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <Pill tone="neutral" dot={false}>{AREA[issue.area]}</Pill>
        {issue.labels.map((l) => (
          <Pill key={l} tone="neutral" dot={false}>{l}</Pill>
        ))}
      </div>
    </button>
  );
}
