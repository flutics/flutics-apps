import { createPortal } from 'react-dom';
import { fmtDate } from './kit/workspace';
import { formatQty, requiredMaterials, type BomSnapshot } from './bom';
import type { OrderRow } from './model';

const n = (v: unknown) => Number(v ?? 0);

export const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body:has(.pr-print) > *:not(.pr-print) { display: none !important; }
  .pr-print { display: block !important; color: #000; background: #fff; }
}
.pr-print { display: none; font-family: system-ui, sans-serif; font-size: 12px; line-height: 1.45; max-width: 180mm; margin: 0 auto; padding: 8mm 0; }
.pr-print h1 { font-size: 18px; margin: 0 0 12px; font-weight: 700; }
.pr-print dl { display: grid; grid-template-columns: 38% 1fr; gap: 6px 12px; margin: 0 0 16px; }
.pr-print dt { font-weight: 600; color: #333; }
.pr-print dd { margin: 0; }
.pr-print .pr-notes { border: 1px solid #ccc; padding: 10px 12px; margin: 12px 0 28px; min-height: 48px; white-space: pre-wrap; }
.pr-print .pr-sign { margin-top: 36px; border-top: 1px solid #000; width: 70%; padding-top: 6px; font-size: 11px; }
.pr-print .pr-mat { width: 100%; border-collapse: collapse; margin: 8px 0 16px; font-size: 11px; }
.pr-print .pr-mat th, .pr-print .pr-mat td { border: 1px solid #ccc; padding: 4px 8px; text-align: left; }
`;

export function PrintSheet({ row, stageLabel }: { row: OrderRow | undefined; stageLabel: string }) {
  if (!row) return null;
  const materials = row.bom ? requiredMaterials(row.bom as BomSnapshot, n(row.qty)) : [];
  const sheet = (
    <div className="pr-print" role="document" aria-hidden="true">
      <h1>Ordem de produção</h1>
      <dl>
        <dt>Número</dt><dd>{row.number ?? row.title}</dd>
        <dt>Cliente</dt><dd>{row.customer ?? '—'}</dd>
        <dt>Produto</dt><dd>{row.product ?? '—'}</dd>
        <dt>Estação</dt><dd>{row.station ?? '—'}</dd>
        <dt>Status</dt><dd>{stageLabel}</dd>
        <dt>Planejado</dt><dd>{n(row.qty)}</dd>
        <dt>Produzido</dt><dd>{n(row.produced_qty)}</dd>
        <dt>Refugo</dt><dd>{n(row.scrap_qty)}</dd>
        <dt>Prazo</dt><dd>{fmtDate(row.due_date ?? undefined)}</dd>
        <dt>Início planejado</dt><dd>{fmtDate(row.planned_start ?? undefined)}</dd>
        <dt>Fim planejado</dt><dd>{fmtDate(row.planned_end ?? undefined)}</dd>
        <dt>Início real</dt><dd>{fmtDate(row.actual_start ?? undefined)}</dd>
        <dt>Fim real</dt><dd>{fmtDate(row.actual_end ?? undefined)}</dd>
        <dt>Responsável</dt><dd>{row.owner_name ?? '—'}</dd>
      </dl>
      {!!materials.length && (
        <>
          <p><strong>Materiais necessários</strong></p>
          <table className="pr-mat">
            <thead><tr><th>SKU</th><th>Material</th><th>Quantidade</th><th>Un.</th></tr></thead>
            <tbody>
              {materials.map((m, i) => (
                <tr key={i}><td>{m.sku}</td><td>{m.name}</td><td>{formatQty(m.qty)}</td><td>{m.uom}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p><strong>Observações</strong></p>
      <div className="pr-notes">{row.subtitle?.trim() || '—'}</div>
      <div className="pr-sign">Assinatura do responsável</div>
    </div>
  );
  return createPortal(sheet, document.body);
}