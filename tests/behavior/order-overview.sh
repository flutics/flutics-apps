#!/usr/bin/env bash
# Behavior: sales.order_overview returns stages, cost snapshot, freight and payment state per order line.
# Run after publishing apps/inventory, billing, shipping and sales to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Acomp $T\"}" >/dev/null
mk_item() { act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1 $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null; qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$1-$T\")|.id" | head -1; }
set_cost() { # item cost: a purchase receipt sets the moving-average cost
  local sup=$(uuid) name="Forn Acomp $T $RANDOM"
  act inventory save_supplier "{\"id\":\"$sup\",\"name\":\"$name\"}" >/dev/null
  act inventory save_supplier_item "{\"supplier_id\":\"$sup\",\"item_id\":\"$1\",\"supplier_sku\":\"X$T$RANDOM\",\"price_minor\":$2,\"moq\":1,\"pack_qty\":1}" >/dev/null
  act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$sup\"}" >/dev/null
  local d=$(qry inventory drafts_list | jq -r "select(.supplier==\"$name\")|.id" | head -1)
  local l=$(qry inventory draft_lines "{\"draft_id\":\"$d\"}" | jq -r .id | head -1)
  prep_draft_receive "$d"
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$1\",\"to_location_id\":\"$LOC\",\"qty\":4,\"client_ref\":\"$(uuid)\"}" >/dev/null
  act inventory receive_draft_line "{\"line_id\":\"$l\",\"item_id\":\"$1\",\"qty\":4,\"location_id\":\"$LOC\"}" >/dev/null
}
# new_order <tag> <item> <qty> <price> [confirm]: prints "<order_id> <line_id>"
new_order() {
  local prod=$(uuid) q=$(uuid) ord
  act sales save_product "{\"id\":\"$prod\",\"code\":\"$1-$T\",\"name\":\"Prod $1 $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$2\",\"list_price_minor\":$4}" >/dev/null
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":$3,\"unit_price_minor\":$4}" >/dev/null
  act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
  act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
  ord=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
  [ "${5:-confirm}" = confirm ] && act sales confirm_order "{\"order_id\":\"$ord\"}" >/dev/null
  echo "$ord $(qry sales order_lines "{\"order_id\":\"$ord\"}" | jq -r .id | head -1)"
}
ov() { qry sales order_overview "{\"order_id\":\"$1\"}" | jq -r "$2"; }

A=$(mk_item OA); set_cost "$A" 1000
read O L < <(new_order OA "$A" 2 5000)
# 1. a confirmed order: 2 x 50,00 = 10000, snapshot cost 1000, nothing else happened yet
expect "one row per line" "$(ov "$O" '.line_id' | wc -l | tr -d ' ')" "1"
expect "line total" "$(ov "$O" '.line_total_minor')" "10000"
expect "unit cost is the snapshot" "$(ov "$O" '.unit_cost_minor')" "1000"
expect "no freight yet" "$(ov "$O" '.freight_minor')" "0"
expect "not paid" "$(ov "$O" '.paid')" "false"
expect "not delivered" "$(ov "$O" '.delivered')" "false"
expect "sold date comes from confirmation" "$(ov "$O" '.confirmed_at != null')" "true"

# 2. freight: one shipment line takes the whole shipment freight
act shipping create_shipment "{\"client_ref\":\"$(uuid)\",\"title\":\"Rem Acomp $T\"}" >/dev/null
S=$(qry shipping shipments_list | jq -r "select(.title==\"Rem Acomp $T\")|.id" | head -1)
act shipping update_shipment "{\"id\":\"$S\",\"freight_minor\":600}" >/dev/null
act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$S\",\"sales_order_line_id\":\"$L\",\"qty\":2,\"amount_minor\":10000}" >/dev/null
expect "line freight is the shipment freight" "$(ov "$O" '.freight_minor')" "600"

# Billing emits billing.order_payment_changed.v1 after each payment and Sales stores it; the dispatcher is asynchronous, so wait for the paid total.
wait_paid() { local i; for i in $(seq 40); do [[ $(ov "$O" '.paid') == "$1" ]] && return; sleep 0.5; done; }
# 3. payment state: partial payment is not paid, full payment is, with the payment date
CLI=$(uuid); act billing save_client "{\"id\":\"$CLI\",\"legal_name\":\"Cliente Acomp $T\",\"sales_account_id\":\"$ACC\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CLI\",\"order_id\":\"$O\",\"order_number\":\"PV-$T\",\"lines\":[{\"sales_order_line_id\":\"$L\",\"line_no\":1,\"qty\":2,\"unit_price_minor\":5000,\"line_total_minor\":10000,\"description\":\"x\"}],\"client_ref\":\"$(uuid)\"}" >/dev/null
INV=$(qry billing invoices_list | jq -r "select(.sales_order_id==\"$O\")|.id" | head -1)
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":4000,\"client_ref\":\"$(uuid)\"}" >/dev/null
sleep 3 # long enough for the dispatcher to have delivered the partial payment
expect "partial payment: not paid" "$(ov "$O" '.paid')" "false"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":6000,\"client_ref\":\"$(uuid)\"}" >/dev/null
wait_paid true
expect "full payment: paid" "$(ov "$O" '.paid')" "true"
expect "paid_at set" "$(ov "$O" '.paid_at != null')" "true"
PAY=$(qry billing payments_list | jq -r "select(.invoice_id==\"$INV\" and .amount_minor==6000 and .status==\"posted\")|.id" | head -1)
act billing reverse_payment "{\"payment_id\":\"$PAY\",\"reason\":\"teste\"}" >/dev/null
wait_paid false
expect "reversal: no longer paid" "$(ov "$O" '.paid')" "false"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":6000,\"client_ref\":\"$(uuid)\"}" >/dev/null
wait_paid true
expect "paid again after a new payment" "$(ov "$O" '.paid')" "true"

# 4. reservation, shipping, delivery
# Confirmation asks Inventory to reserve; the dispatcher applies the result asynchronously.
for _ in $(seq 40); do [[ $(ov "$O" '.reserved') == "true" ]] && break; sleep 0.5; done
expect "reserved when fully reserved" "$(ov "$O" '.reserved and .reserved_at != null')" "true"
act sales mark_shipped_v1 "{\"order_id\":\"$O\"}" >/dev/null
expect "shipped_at set" "$(ov "$O" '.shipped_at != null')" "true"
expect "flags are never null" "$(ov "$O" '[.paid,.reserved,.delivered]|map(type)|unique|join(",")')" "boolean"
act sales mark_delivered_v1 "{\"order_id\":\"$O\"}" >/dev/null
expect "delivery by the shipping contract marks the line delivered" "$(ov "$O" '.delivered and .delivered_at != null')" "true"

# 5. no cost snapshot -> null (not zero); drafts are not listed
B=$(mk_item OB)
read O2 L2 < <(new_order OB "$B" 1 3000)
expect "no item cost: unit cost null" "$(ov "$O2" '.unit_cost_minor')" "null"
read O3 L3 < <(new_order OC "$(mk_item OC)" 1 3000 draft)
expect "a draft order is not listed" "$(ov "$O3" '.line_id' | wc -l | tr -d ' ')" "0"
finish
