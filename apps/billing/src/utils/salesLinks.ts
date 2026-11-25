/** ponytail: shell URL convention until platform exposes cross-app shellHref(slug). */
export function salesOrderHref(orderId: string): string {
  return `/sales#/pedidos/${orderId}`;
}

export function salesOrderLineHref(orderId: string, lineId: string): string {
  return `/sales#/pedidos/${orderId}/itens/${lineId}`;
}