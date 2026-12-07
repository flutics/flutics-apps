/** Due date (YYYY-MM-DD, local) from a supplier's payment terms such as "30 dias boleto" or "28 ddl". */
// shortcut: one bill per receipt, due at the first number in the terms ("30/60 dias" bills at 30; no number means due today); split installments when Billing supports them.
export function receiptDueDate(terms: unknown, today = new Date()): string {
  const days = Number(/\d+/.exec(String(terms ?? ''))?.[0] ?? 0);
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
