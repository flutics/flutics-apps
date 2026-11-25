import { Steps, theme, Typography } from 'antd';
import { formatDatePt, LINE_STAGE_LABEL, LINE_STAGE_ORDER, type LineStage } from '../utils/labels';

type LineStatusRow = {
  stage: string;
  stage_no: number;
  reserved_complete_at?: string | null;
  assembly_started_at?: string | null;
  finished_at?: string | null;
  shipped_at?: string | null;
};

function stageIndex(stage: string): number {
  const idx = LINE_STAGE_ORDER.indexOf(stage as LineStage);
  return idx >= 0 ? idx : 0;
}

function stepDescription(stage: LineStage, row: LineStatusRow): string | undefined {
  switch (stage) {
    case 'pecas_reservadas':
      return row.reserved_complete_at ? formatDatePt(row.reserved_complete_at) : undefined;
    case 'em_montagem':
      return row.assembly_started_at ? formatDatePt(row.assembly_started_at) : undefined;
    case 'em_estoque':
      return row.finished_at ? formatDatePt(row.finished_at) : undefined;
    case 'em_expedicao':
      return row.shipped_at ? formatDatePt(row.shipped_at) : undefined;
    default:
      return undefined;
  }
}

export function LineTimeline({ row }: { row: LineStatusRow }) {
  const { token } = theme.useToken();
  const current = stageIndex(row.stage);

  return (
    <div>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Linha do tempo do item
      </Typography.Title>
      <Steps
        direction="vertical"
        current={current}
        items={LINE_STAGE_ORDER.map((stage) => ({
          title: LINE_STAGE_LABEL[stage],
          description: stepDescription(stage, row),
          status:
            stageIndex(stage) < current ? 'finish' : stageIndex(stage) === current ? 'process' : 'wait',
        }))}
        style={{
          background: token.colorFillQuaternary,
          padding: token.paddingMD,
          borderRadius: token.borderRadiusLG,
        }}
      />
    </div>
  );
}