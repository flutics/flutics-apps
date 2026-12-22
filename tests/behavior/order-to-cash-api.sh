#!/usr/bin/env bash
# Behavior (E13): an order driven only through the API reserves on confirm, issues stock on delivery
# and closes when its paid total covers it, in either order of delivery and payment.
# Needs inventory, sales, billing and shipping published; event glue is async, so steps poll.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
for app in inventory sales billing shipping; do grep -qw "$app" <<<"$APPS" || { echo "skip: $app not installed"; exit 0; }; done
wait_for() { local want=$1; shift; for _ in $(seq 25); do [[ $("$@") == "$want" ]] && return; sleep 1; done; }

LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
[[ -n $LOC ]] || { act inventory save_location '{"code":"PRINCIPAL","name":"Principal","kind":"warehouse","reservable":true,"sort":1}' >/dev/null; LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1); }
act inventory save_item "{\"sku\":\"OC-$T\",\"name\":\"Item OC $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"OC-$T\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
AC=$(uuid); P=$(uuid); TERM=$(uuid)
act sales save_payment_term "{\"id\":\"$TERM\",\"name\":\"30/70 OC $T\",\"installments\":[{\"bp\":3000,\"days\":0,\"from\":\"confirm\"},{\"bp\":7000,\"days\":30,\"from\":\"confirm\"}]}" >/dev/null
act sales save_account "{\"id\":\"$AC\",\"legal_name\":\"Conta OC $T Ltda\",\"payment_term_id\":\"$TERM\"}" >/dev/null
act sales save_product "{\"id\":\"$P\",\"code\":\"OC-$T\",\"name\":\"Produto OC $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$ITEM\",\"list_price_minor\":5000}" >/dev/null
stock() { qry inventory stock_list "{\"q\":\"OC-$T\"}" | jq -r '"\(.on_hand|tonumber|floor)/\(.reserved|tonumber|floor)"'; }

# new_order <qty>: confirmed order through the API only; sets O, L, N and INV.
new_order() {
  O=$(uuid); L=$(uuid)
  act sales save_order "{\"id\":\"$O\",\"account_id\":\"$AC\"}" >/dev/null
  act sales save_order_line "{\"id\":\"$L\",\"order_id\":\"$O\",\"line_no\":1,\"product_id\":\"$P\",\"qty\":$1,\"unit_price_minor\":5000}" >/dev/null
  act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
  N=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.number")
  for _ in $(seq 25); do INV=$(qry billing invoices_list | jq -r "select(.sales_order_id==\"$O\")|.id"); [[ -n $INV ]] && break; sleep 1; done
}
status() { qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.status"; }
paid() { qry sales order_payment "{\"order_id\":\"$O\"}" | jq -r .paid_minor; }
delivered_qty() { qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r '.delivered_qty|tonumber|floor|if . >= 1 then 1 else 0 end'; }
# deliver: a shipment without lines covers the whole order.
deliver() {
  local sh; sh=$(uuid)
  act shipping create_shipment "{\"title\":\"Remessa $N\",\"sales_order_ref\":\"$N\",\"client_ref\":\"$sh\"}" >/dev/null
  SHID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N\")|.id")
  act shipping dispatch_shipment "{\"id\":\"$SHID\"}" >/dev/null
  wait_for shipped status
  act shipping move_shipment "{\"id\":\"$SHID\",\"stage\":\"entregue\"}" >/dev/null
  wait_for 1 delivered_qty
}
pay_all() { # pay the installments of the invoice from sequence $1 (default 1) in full
  local row
  while read -r row; do
    act billing record_payment "{\"invoice_id\":\"$INV\",\"installment_id\":\"$(jq -r .id <<<"$row")\",\"amount_minor\":$(jq -r .amount_minor <<<"$row"),\"client_ref\":\"$(uuid)\"}" >/dev/null
  done < <(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -c "select(.seq >= ${1:-1})")
}

echo "== confirm reserves, delivery issues, partial payment keeps the order open, full payment closes it"
new_order 2
expect "confirm created the invoice" "$([[ -n $INV ]] && echo yes || echo no)" "yes"
wait_for 10/2 stock
expect "confirm reserved the line, stock still on hand" "$(stock)" "10/2"
deliver
wait_for 8/0 stock
expect "delivery issued the stock and consumed the reservation" "$(stock)" "8/0"
wait_for delivered status
expect "delivered order is not closed yet" "$(status)" "delivered"
FIRST=$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -s 'sort_by(.seq)|.[0]')
act billing record_payment "{\"invoice_id\":\"$INV\",\"installment_id\":\"$(jq -r .id <<<"$FIRST")\",\"amount_minor\":3000,\"client_ref\":\"$(uuid)\"}" >/dev/null
wait_for 3000 paid
expect "partial payment reached the order" "$(paid)" "3000"
expect "partial payment does not close the order" "$(status)" "delivered"
pay_all 2
wait_for closed status
expect "full payment closes the delivered order" "$(status)" "closed"
act sales close_order_v1 "{\"order_id\":\"$O\"}" >/dev/null 2>&1 && R=accepted || R=rejected
expect "closing again is refused" "$R" "rejected"

echo "== paid before delivery: delivery closes the order"
new_order 1
pay_all
wait_for 5000 paid
expect "payment before delivery does not close an unshipped order" "$(status)" "confirmed"
deliver
wait_for closed status
expect "delivery of a paid order closes it" "$(status)" "closed"

echo "== paid after dispatch, before delivery: the order waits for delivery, then closes"
new_order 1
act shipping create_shipment "{\"title\":\"Remessa $N\",\"sales_order_ref\":\"$N\",\"client_ref\":\"$(uuid)\"}" >/dev/null
SHID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N\")|.id")
act shipping dispatch_shipment "{\"id\":\"$SHID\"}" >/dev/null
wait_for shipped status
pay_all
wait_for 5000 paid
expect "a shipped order is not closed by payment" "$(status)" "shipped"
act shipping move_shipment "{\"id\":\"$SHID\",\"stage\":\"entregue\"}" >/dev/null
wait_for closed status
wait_for 6/0 stock
expect "its delivery then closes it and issues the stock" "$(status)/$(stock)" "closed/6/0"

echo "== a reversed payment keeps a delivered order open"
new_order 1
pay_all
wait_for 5000 paid
for PAY in $(qry billing payments_list "{\"invoice_id\":\"$INV\"}" | jq -r 'select(.status=="posted")|.id'); do act billing reverse_payment "{\"payment_id\":\"$PAY\"}" >/dev/null; done
wait_for 0 paid
expect "reversal brings the paid total back" "$(paid)" "0"
deliver
wait_for delivered status
expect "unpaid delivered order stays delivered" "$(status)" "delivered"
finish
