import { Steps, theme, Typography } from 'antd';
import { formatDatePt, LINE_STAGE_LABEL, LINE_STAGE_ORDER, type LineStage } from '../utils/labels';

type LineStatusRow = {
  stage: string;
  stage_no: number;
  make_policy?: string;
  reserved_complete_at?: string | null;
  assembly_started_at?: string | null;
  finished_at?: string | null;
  shipped_at?: string | null;
};

function stagesForPolicy(makePolicy: string | undefined): LineStage[] {
  if (makePolicy === 'buy' || makePolicy === 'resell') {
    return LINE_STAGE_ORDER.filter((s) => s !== 'em_montagem');
  }
  return LINE_STAGE_ORDER;
}

function stageIndex(stage: string, stages: LineStage[]): number {
  const idx = stages.indexOf(stage as LineStage);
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
  const stages = stagesForPolicy(row.make_policy);
  const current = stageIndex(row.stage, stages);

  return (
    <div>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Linha do tempo do item
      </Typography.Title>
      {row.make_policy && row.make_policy !== 'make' && (
        <Typography.Text type="secondary" style={{ display: 'block', marginBottom: token.marginSM }}>
          Montagem não se aplica ({row.make_policy})
        </Typography.Text>
      )}
      <Steps
        direction="vertical"
        current={current}
        items={stages.map((stage) => ({
          title: LINE_STAGE_LABEL[stage],
          description: stepDescription(stage, row),
          status: stageIndex(stage, stages) < current ? 'finish' : stageIndex(stage, stages) === current ? 'process' : 'wait',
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