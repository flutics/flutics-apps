import { theme } from 'antd';
import { PageHeader } from '../flutics-ui';
import { BOARD_COLUMNS, STATUS } from '../utils/labels';

/** Skeleton (stage 1): Linear-style kanban — one column per workflow status. */
export function BoardPage() {
  const { token } = theme.useToken();
  return (
    <>
      <PageHeader title="Quadro" subtitle="Issues por status, no estilo quadro." />
      <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8 }}>
        {BOARD_COLUMNS.map((s) => (
          <div key={s} style={{ flex: '0 0 272px', background: token.colorBgContainer, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 14, minHeight: 360 }}>
            <div style={{ padding: '12px 14px', borderBottom: `1px solid ${token.colorBorderSecondary}`, fontWeight: 600, fontSize: 13.5 }}>{STATUS[s].label}</div>
            <div style={{ padding: 14, color: token.colorTextTertiary, fontSize: 13 }}>Sem issues</div>
          </div>
        ))}
      </div>
    </>
  );
}
