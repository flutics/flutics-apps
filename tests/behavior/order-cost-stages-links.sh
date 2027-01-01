#!/usr/bin/env bash
# Behavior: line cost snapshot + backfill, order stage dates, shipment-line freight split, payment links to the order.
# Run after publishing apps/sales, apps/billing, apps/shipping and apps/inventory to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Custo $T\"}" >/dev/null
# new_order <tag> <item> <qty> <price>: prints "<order_id> <line_id>" for a confirmed order
new_order() {
  local prod=$(uuid) q=$(uuid) ord
  act sales save_product "{\"id\":\"$prod\",\"code\":\"$1-$T\",\"name\":\"Prod $1 $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$2\",\"list_price_minor\":$4}" >/dev/null
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":$3,\"unit_price_minor\":$4}" >/dev/null
  act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
  act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
  ord=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
  act sales confirm_order "{\"order_id\":\"$ord\"}" >/dev/null
  echo "$ord $(qry sales order_lines "{\"order_id\":\"$ord\"}" | jq -r .id | head -1)"
}
mk_item() { act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1 $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null; qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$1-$T\")|.id" | head -1; }
set_cost() { # item cost: a purchase receipt sets the moving-average cost (D4)
  local sup=$(uuid) name="Forn BT $T $RANDOM"
  act inventory save_supplier "{\"id\":\"$sup\",\"name\":\"$name\"}" >/dev/null
  act inventory save_supplier_item "{\"supplier_id\":\"$sup\",\"item_id\":\"$1\",\"supplier_sku\":\"X$T$RANDOM\",\"price_minor\":$2,\"moq\":1,\"pack_qty\":1}" >/dev/null
  act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$sup\"}" >/dev/null
  local d=$(qry inventory drafts_list | jq -r "select(.supplier==\"$name\")|.id" | head -1)
  local l=$(qry inventory draft_lines "{\"draft_id\":\"$d\"}" | jq -r .id | head -1)
  prep_draft_receive "$d"
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$1\",\"to_location_id\":\"$LOC\",\"qty\":4,\"client_ref\":\"$(uuid)\"}" >/dev/null
  act inventory receive_draft_line "{\"line_id\":\"$l\",\"item_id\":\"$1\",\"qty\":4,\"location_id\":\"$LOC\"}" >/dev/null
}
lcost() { qry sales order_lines "{\"order_id\":\"$1\"}" | jq -r '.unit_cost_minor' | head -1; }
ostamp() { qry sales order_detail "{\"order_id\":\"$1\"}" | jq -r ".$2 != null"; }

# 1. cost snapshot at confirm, taken from the item cost; later cost changes leave it alone; backfill fills old rows
A=$(mk_item CA); set_cost "$A" 1000
read O1 L1 < <(new_order CA "$A" 10 5000)
expect "confirm snapshots the item cost on the line" "$(lcost "$O1")" "1000"
B=$(mk_item CB)
read O2 L2 < <(new_order CB "$B" 1 3000)
expect "no item cost: line cost stays empty" "$(lcost "$O2")" "null"
set_cost "$B" 700
expect "a later item cost does not rewrite the snapshot" "$(lcost "$O2")" "null"
act sales backfill_line_costs '{}' >/dev/null
expect "backfill fills the confirmed line without a cost" "$(lcost "$O2")" "700"
act sales backfill_line_costs '{}' >/dev/null
expect "backfill keeps an existing snapshot" "$(lcost "$O1")" "1000"

# 2. stage dates are set where each event happens
expect "confirmed_at set on confirm" "$(ostamp "$O1" confirmed_at)" "true"
for f in reserved_at shipped_at delivered_at paid_at; do expect "$f empty before its event" "$(ostamp "$O1" $f)" "false"; done
# Confirmation asks Inventory to reserve; 8 of 10 units are on hand, so the order stays partially reserved.
for _ in $(seq 40); do [[ $(qry sales order_detail "{\"order_id\":\"$O1\"}" | jq -r .reservation_state) == "partial" ]] && break; sleep 0.5; done
expect "a short reservation leaves reserved_at empty" "$(ostamp "$O1" reserved_at)" "false"
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$A\",\"to_location_id\":\"$LOC\",\"qty\":4,\"client_ref\":\"$(uuid)\"}" >/dev/null
act sales reserve_order "{\"order_id\":\"$O1\"}" >/dev/null
for _ in $(seq 40); do [[ $(ostamp "$O1" reserved_at) == "true" ]] && break; sleep 0.5; done
expect "reserved_at set when fully reserved" "$(ostamp "$O1" reserved_at)" "true"
act sales mark_shipped_v1 "{\"order_id\":\"$O1\"}" >/dev/null
expect "shipped_at set on ship" "$(ostamp "$O1" shipped_at)" "true"
act sales mark_delivered_v1 "{\"order_id\":\"$O1\"}" >/dev/null
expect "delivered_at set on delivery" "$(ostamp "$O1" delivered_at)" "true"
expect "paid_at still empty before payment" "$(ostamp "$O1" paid_at)" "false"
act sales close_order_v1 "{\"order_id\":\"$O1\"}" >/dev/null
expect "paid_at set when the paid order closes" "$(ostamp "$O1" paid_at)" "true"

# 3. freight split per shipment line (read through sales.order_line_freight)
O3L3=$(new_order CC "$(mk_item CC)" 1 8000); O3=${O3L3% *}; L3=${O3L3#* }
shp() { act shipping create_shipment "{\"client_ref\":\"$(uuid)\",\"title\":\"Rem $1 $T\"}" >/dev/null; qry shipping shipments_list | jq -r "select(.title==\"Rem $1 $T\")|.id" | head -1; }
sline() { act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$1\",\"sales_order_line_id\":\"$2\",\"qty\":1$3,\"amount_minor\":$4}" >/dev/null; }
fr() { qry sales order_line_freight "{\"order_id\":\"$1\"}" | jq -r "select(.shipment_id==\"$2\")|\"\(.basis) \(.freight_minor)\""; }
S1=$(shp w); act shipping update_shipment "{\"id\":\"$S1\",\"freight_minor\":1000}" >/dev/null
sline "$S1" "$L1" ',"weight_g":3000' 100; sline "$S1" "$L3" ',"weight_g":1000' 9900
expect "freight follows weight when every line has one" "$(fr "$O1" "$S1")" "weight 750"
expect "the other line gets the rest" "$(fr "$O3" "$S1")" "weight 250"
S2=$(shp r); act shipping update_shipment "{\"id\":\"$S2\",\"freight_minor\":1001}" >/dev/null
sline "$S2" "$L1" ',"weight_g":3000' 100; sline "$S2" "$L3" '' 9900
expect "unknown weight on a line falls back to revenue (1%)" "$(fr "$O1" "$S2")" "revenue 10"
expect "revenue split: the rest, sum = freight" "$(fr "$O3" "$S2")" "revenue 991"

# 4. payments carry the order, and the line when the invoice has one line
CLI=$(uuid); act billing save_client "{\"id\":\"$CLI\",\"legal_name\":\"Cliente Custo $T\",\"sales_account_id\":\"$ACC\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CLI\",\"order_id\":\"$O3\",\"order_number\":\"PV-$T\",\"lines\":[{\"sales_order_line_id\":\"$L3\",\"line_no\":1,\"qty\":1,\"unit_price_minor\":8000,\"line_total_minor\":8000,\"description\":\"x\"}],\"client_ref\":\"$(uuid)\"}" >/dev/null
INV=$(qry billing invoices_list | jq -r "select(.sales_order_id==\"$O3\")|.id" | head -1)
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":3000,\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "payment links to the order and its only line" "$(qry billing payments_list "{\"invoice_id\":\"$INV\"}" | jq -r '"\(.sales_order_id) \(.sales_order_line_id)"')" "$O3 $L3"
finish
