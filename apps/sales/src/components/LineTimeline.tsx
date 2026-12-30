import { t } from '../i18n';
import { Progress, Steps, theme, Typography } from 'antd';
import dayjs from 'dayjs';
import {
  formatDatePt,
  formatDateShort,
  formatDateTimeShort,
  formatQty,
  LINE_STAGE_LABEL,
  LINE_STAGE_ORDER,
  type LineStage,
} from '../utils/labels';
import { useBreakpoint } from '../hooks/useBreakpoint';

export type LineTimelineRow = {
  stage: string;
  stage_no: number;
  qty: number;
  uom?: string;
  delivered_qty?: number;
  finished_qty?: number;
  shipped_qty?: number;
  make_policy?: string;
  reserved_complete_at?: string | null;
  assembly_started_at?: string | null;
  finished_at?: string | null;
  shipped_at?: string | null;
  confirmed_at?: string | null;
  promised_date?: string | null;
  component_count?: number | null;
  components_reserved?: number | null;
  assembly_in_progress?: number;
  confirmed_by?: string | null;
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

function stepDescription(stage: LineStage, row: LineTimelineRow): string | undefined {
  const qty = Number(row.qty);
  switch (stage) {
    case 'pedido':
      return row.confirmed_at
        ? [formatDateTimeShort(row.confirmed_at), row.confirmed_by].filter(Boolean).join(' · ')
        : undefined;
    case 'pecas_reservadas': {
      const at = row.reserved_complete_at ? formatDateTimeShort(row.reserved_complete_at) : undefined;
      const comp = row.component_count
        ? t('{{done}} of {{total}} components', { done: row.components_reserved ?? 0, total: row.component_count })
        : undefined;
      return [at, comp].filter(Boolean).join(' · ') || undefined;
    }
    case 'em_montagem': {
      const start = row.assembly_started_at ? t('since {{date}}', { date: formatDateTimeShort(row.assembly_started_at) }) : undefined;
      const unit = row.uom === 'un' ? t('parts') : row.uom;
      const wip = row.assembly_in_progress != null && row.assembly_in_progress > 0
        ? t('{{done}} of {{qty}}', { done: row.assembly_in_progress, qty: formatQty(qty, unit) })
        : undefined;
      return [start, wip].filter(Boolean).join(' · ') || undefined;
    }
    case 'em_estoque':
      if (row.finished_at) return formatDatePt(row.finished_at);
      if (row.promised_date) return t('expected {{date}}', { date: dayjs(row.promised_date).subtract(9, 'day').format('DD/MM') });
      return undefined;
    case 'em_expedicao':
      return row.shipped_at ? formatDatePt(row.shipped_at) : undefined;
    case 'entregue':
      return row.promised_date ? t('promised {{date}}', { date: formatDateShort(row.promised_date) }) : undefined;
    default:
      return undefined;
  }
}

function stepStatus(stage: LineStage, stages: LineStage[], current: number) {
  const idx = stageIndex(stage, stages);
  if (idx < current) return 'finish' as const;
  if (idx === current) return 'process' as const;
  return 'wait' as const;
}

export function LineTimeline({ row }: { row: LineTimelineRow }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const stages = stagesForPolicy(row.make_policy);
  const current = stageIndex(row.stage, stages);
  const inAssembly = Number(row.assembly_in_progress ?? 0);
  const lineQty = Number(row.qty);

  return (
    <div
      style={{
        background: token.colorBgContainer,
        borderRadius: token.borderRadiusLG,
        border: `1px solid ${token.colorBorderSecondary}`,
        padding: mobile ? token.paddingMD : token.paddingLG,
      }}
    >
      {row.make_policy && row.make_policy !== 'make' && (
        <Typography.Text type="secondary" style={{ display: 'block', marginBottom: token.marginSM }}>
          {t('Assembly does not apply ({{policy}})', { policy: row.make_policy })}
        </Typography.Text>
      )}
      <Steps
        direction={mobile ? 'vertical' : 'horizontal'}
        current={current}
        responsive={false}
        size={mobile ? 'default' : 'small'}
        items={stages.map((stage) => ({
          title: mobile ? LINE_STAGE_LABEL[stage] : (
            <span style={{ fontSize: 12, fontWeight: stageIndex(stage, stages) === current ? 600 : 500 }}>
              {LINE_STAGE_LABEL[stage]}
            </span>
          ),
          description: stepDescription(stage, row) ? (
            <span style={{ fontSize: mobile ? 13 : 11, color: token.colorTextSecondary }}>{stepDescription(stage, row)}</span>
          ) : undefined,
          status: stepStatus(stage, stages, current),
        }))}
      />
      {mobile && row.stage === 'em_montagem' && inAssembly > 0 && lineQty > 0 && (
        <Progress
          percent={Math.round((inAssembly / lineQty) * 100)}
          showInfo={false}
          strokeColor="#6D28D9"
          style={{ marginTop: token.marginMD }}
        />
      )}
    </div>
  );
}