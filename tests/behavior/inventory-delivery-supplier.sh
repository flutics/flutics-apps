#!/usr/bin/env bash
# Behavior: delivery takes stock out and clears reservations (D1); purchase drafts carry a supplier (D3).
# Run after publishing apps/inventory to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)

echo "== D1 delivery issues stock and consumes the reservation"
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
SKU="BT-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Teste $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU\")|.id" | head -1)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
SO=$(uuid); LINE=$(uuid)
PAY="[{\"sales_order_line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":4}]"
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$SO\",\"revision\":1,\"source_key\":\"bt-res-$T\",\"payload\":$PAY}" >/dev/null
stock() { qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU\")|\"\(.on_hand)/\(.reserved)\""; }
expect "reserved before delivery (on_hand/reserved)" "$(stock)" "10/4"
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO\",\"revision\":0,\"source_key\":\"bt-dlv1-$T\",\"payload\":[{\"sales_order_line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":3}]}" >/dev/null
expect "partial delivery of 3 keeps 1 reserved" "$(stock)" "7/1"
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO\",\"revision\":0,\"source_key\":\"bt-dlv2-$T\",\"payload\":[{\"sales_order_line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":1}]}" >/dev/null
expect "full delivery clears the reservation" "$(stock)" "6/0"
if act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO\",\"revision\":0,\"source_key\":\"bt-dlv2-$T\",\"payload\":[{\"sales_order_line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":1}]}" >/dev/null 2>&1; then
  expect "repeated source_key is rejected" "accepted" "rejected"
else expect "repeated source_key is rejected" "rejected" "rejected"; fi
expect "stock not changed by the rejected repeat" "$(stock)" "6/0"
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO\",\"revision\":0,\"source_key\":\"bt-dlv3-$T\",\"payload\":[{\"sales_order_line_id\":\"$(uuid)\",\"item_id\":\"$ITEM\",\"qty\":100}]}" >/dev/null
expect "delivery above stock issues only what exists" "$(stock)" "0/0"

echo "== D1 a delivery never issues more units than Sales reported delivered"
SKU4="BT4-$T"
act inventory save_item "{\"sku\":\"$SKU4\",\"name\":\"Teste4 $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM4=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU4\")|.id" | head -1)
stock4() { qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU4\")|\"\(.on_hand)/\(.reserved)\""; }
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM4\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
SO4=$(uuid); L4=$(uuid)
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$SO4\",\"revision\":1,\"source_key\":\"bt-r4-$T\",\"payload\":[{\"sales_order_line_id\":\"$L4\",\"item_id\":\"$ITEM4\",\"qty\":5}]}" >/dev/null
# Sales reported 3 delivered: a request for 5 issues only 3.
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO4\",\"revision\":0,\"source_key\":\"bt-d4a-$T\",\"payload\":[{\"sales_order_line_id\":\"$L4\",\"item_id\":\"$ITEM4\",\"qty\":5,\"delivered_total\":3}]}" >/dev/null
expect "the issue stops at the delivered total" "$(stock4)" "7/2"
# A second request with another source_key for the same delivered total changes nothing.
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO4\",\"revision\":0,\"source_key\":\"bt-d4b-$T\",\"payload\":[{\"sales_order_line_id\":\"$L4\",\"item_id\":\"$ITEM4\",\"qty\":5,\"delivered_total\":3}]}" >/dev/null
expect "the same delivered total is not issued twice" "$(stock4)" "7/2"
# Sales now reports all 5 delivered: only the 2 remaining units leave.
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO4\",\"revision\":0,\"source_key\":\"bt-d4c-$T\",\"payload\":[{\"sales_order_line_id\":\"$L4\",\"item_id\":\"$ITEM4\",\"qty\":5,\"delivered_total\":5}]}" >/dev/null
expect "the raised delivered total issues just the remaining units" "$(stock4)" "5/0"

echo "== D1 delivering a line must not release another order's reservation"
SKU3="BT3-$T"
act inventory save_item "{\"sku\":\"$SKU3\",\"name\":\"Teste3 $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM3=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU3\")|.id" | head -1)
stock3() { qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU3\")|\"\(.on_hand)/\(.reserved)\""; }
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM3\",\"to_location_id\":\"$LOC\",\"qty\":2,\"client_ref\":\"$(uuid)\"}" >/dev/null
L1=$(uuid); L2=$(uuid); SO1=$(uuid); SO2=$(uuid)
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$SO1\",\"revision\":1,\"source_key\":\"bt-r1-$T\",\"payload\":[{\"sales_order_line_id\":\"$L1\",\"item_id\":\"$ITEM3\",\"qty\":5}]}" >/dev/null
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM3\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$SO2\",\"revision\":1,\"source_key\":\"bt-r2-$T\",\"payload\":[{\"sales_order_line_id\":\"$L2\",\"item_id\":\"$ITEM3\",\"qty\":4}]}" >/dev/null
expect "two orders reserved (on_hand/reserved)" "$(stock3)" "12/6"
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$SO1\",\"revision\":0,\"source_key\":\"bt-d3-$T\",\"payload\":[{\"sales_order_line_id\":\"$L1\",\"item_id\":\"$ITEM3\",\"qty\":5}]}" >/dev/null
expect "order 1 delivered; order 2 keeps its 4 reserved" "$(stock3)" "7/4"

echo "== D3 purchase draft carries the supplier without a preferred flag"
SUPNAME="Forn $T"
SUP=$(uuid)
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPNAME\"}" >/dev/null
SKU2="BT2-$T"
act inventory save_item "{\"sku\":\"$SKU2\",\"name\":\"Teste2 $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null
ITEM2=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU2\")|.id" | head -1)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM2\",\"supplier_sku\":\"X$T\",\"price_minor\":1000,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
GOT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPNAME\")|.supplier" | head -1)
expect "draft for the item's only supplier has that supplier" "$GOT" "$SUPNAME"
finish
