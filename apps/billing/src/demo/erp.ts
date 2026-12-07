// Demo data for the E8/E9 screens, shaped like billing.bills and billing.invoices. Not read from the backend yet.
export type DemoBill = {
  id: string;
  supplier: string;
  document: string;
  category: string;
  due: string;
  amount_minor: number;
  entered_by: string;
  status: 'pending' | 'approved' | 'rejected';
  decided_by: string | null;
  reason: string | null;
};

export const APPROVERS = ['Financeiro', 'Diretoria'];
export const DEFAULT_THRESHOLD_MINOR = 500_000;

export const DEMO_BILLS: DemoBill[] = [
  { id: 'b1', supplier: 'Fornecedor 04', document: 'NF 8841', category: 'Matéria-prima', due: '2026-12-18', amount_minor: 1_284_000, entered_by: 'Compras', status: 'pending', decided_by: null, reason: null },
  { id: 'b2', supplier: 'Fornecedor 11', document: 'NF 2207', category: 'Embalagens', due: '2026-12-15', amount_minor: 642_500, entered_by: 'Compras', status: 'pending', decided_by: null, reason: null },
  { id: 'b3', supplier: 'Fornecedor 02', document: 'NF 5530', category: 'Frete', due: '2026-12-12', amount_minor: 518_000, entered_by: 'Logística', status: 'pending', decided_by: null, reason: null },
  { id: 'b4', supplier: 'Fornecedor 07', document: 'NF 1096', category: 'Serviços', due: '2026-12-22', amount_minor: 96_000, entered_by: 'Administrativo', status: 'approved', decided_by: 'Financeiro', reason: null },
  { id: 'b5', supplier: 'Fornecedor 09', document: 'NF 7312', category: 'Matéria-prima', due: '2026-12-10', amount_minor: 2_150_000, entered_by: 'Compras', status: 'approved', decided_by: 'Diretoria', reason: null },
  { id: 'b6', supplier: 'Fornecedor 15', document: 'NF 3318', category: 'Manutenção', due: '2026-12-20', amount_minor: 733_000, entered_by: 'Administrativo', status: 'rejected', decided_by: 'Financeiro', reason: 'Valor acima do pedido' },
];

export type DemoInvoice = { id: string; number: string; client: string; total_minor: number; paid_minor: number };
export type DemoCredit = { id: string; number: string; invoice_id: string; issued_on: string; amount_minor: number; reason: string };

export const DEMO_INVOICES: DemoInvoice[] = [
  { id: 'i1', number: 'NF-26-0001', client: 'Cliente 01', total_minor: 1_800_000, paid_minor: 600_000 },
  { id: 'i2', number: 'NF-26-0002', client: 'Cliente 02', total_minor: 920_000, paid_minor: 920_000 },
  { id: 'i3', number: 'NF-26-0003', client: 'Cliente 03', total_minor: 2_400_000, paid_minor: 0 },
  { id: 'i4', number: 'NF-26-0004', client: 'Cliente 04', total_minor: 450_000, paid_minor: 150_000 },
];

export const DEMO_CREDITS: DemoCredit[] = [
  { id: 'c1', number: 'NC-26-0001', invoice_id: 'i1', issued_on: '2026-12-02', amount_minor: 200_000, reason: 'Devolução parcial' },
  { id: 'c2', number: 'NC-26-0002', invoice_id: 'i2', issued_on: '2026-12-04', amount_minor: 120_000, reason: 'Desconto comercial' },
  { id: 'c3', number: 'NC-26-0003', invoice_id: 'i3', issued_on: '2026-12-05', amount_minor: 400_000, reason: 'Item faltante' },
];

/** Open balance = total − payments − credit notes; a negative result is a refund due. */
export const openBalance = (inv: DemoInvoice, credits: DemoCredit[]) =>
  inv.total_minor - inv.paid_minor - credits.filter((c) => c.invoice_id === inv.id).reduce((s, c) => s + c.amount_minor, 0);
