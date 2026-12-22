import { useState } from 'react';
import { Button, Tag } from 'antd';
import { action, toast } from '@flutics/sdk';
import { stockLines } from './bom';
import { run } from './kit/backend';
import { fmtDate } from './kit/workspace';
import type { OrderRow } from './model';

const NO_LINES = 'Ordem concluída sem baixa de estoque (sem lista de materiais com SKU ou sem produção apurada).';

export async function syncWorkOrderStock(row: OrderRow, onDone?: () => void): Promise<void> {
  const { lines } = stockLines(row);
  if (!lines.length) {
    toast(NO_LINES, 'error');
    onDone?.();
    return;
  }
  try {
    await action('inventory.post_work_order_stock_v1', { ref: row.id, lines });
    const marked = await run('mark_stock_synced', { id: row.id });
    if (marked) toast('Estoque atualizado.', 'success');
    onDone?.();
  } catch (e) {
    const detail = (e instanceof Error && e.message ? e.message : 'Estoque indisponível').replace(/\.$/, '');
    toast(`Ordem concluída. Estoque não atualizado: ${detail}. Você pode tentar de novo na ordem.`, 'error');
    onDone?.();
  }
}

export function WorkOrderStockSync({ row, onChanged }: { row: OrderRow; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  if (row.stage !== 'concluida' || row.sales_order_line_id || !row.bom) return null;
  const synced = row.stock_synced_at;
  return (
    <div className="pr-stock-sync">
      <Tag color={synced ? 'success' : 'orange'}>
        {synced ? `Estoque atualizado em ${fmtDate(synced)}` : 'Estoque pendente'}
      </Tag>
      {!synced && (
        <Button
          size="small"
          loading={busy}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await syncWorkOrderStock(row, onChanged);
            } finally {
              setBusy(false);
            }
          }}
        >
          Atualizar estoque
        </Button>
      )}
    </div>
  );
}