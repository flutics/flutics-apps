/** Query string for MovePage stock-in preset (`kind` defaults to receipt on that route). */
export function stockReceiptMoveSearch(itemId: string): string {
  return `?item=${encodeURIComponent(itemId)}`;
}