#!/usr/bin/env bash
# Behavior: work-order stock consume treats this line's reservations as available (like assembly_consume).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
inv_schema() { $FLUTICS_PSQL -Atc "select schema_name from flutics.apps where slug='inventory'"; }
res_sum() {
  local sch; sch=$(inv_schema)
  $FLUTICS_PSQL -Atc "select coalesce(sum(qty),0) from $sch.reservations where sales_order_line_id='$1'::uuid and item_id='$2'::uuid and status='active' and deleted_at is null"
}
mv_consume() { qry inventory movements_recent '{"limit":200}' | jq -r "select(.reason==\"OP $1\" and .kind==\"assembly_consume\")|.qty|tonumber" | head -1; }
COMP_SKU="WO-CP-$T"
OUT_SKU="WO-FG-$T"
act inventory save_item "{\"sku\":\"$COMP_SKU\",\"name\":\"Comp WO $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
COMP=$(qry inventory stock_list "{\"q\":\"$COMP_SKU\"}" | jq -r .id | head -1)
act inventory save_item "{\"sku\":\"$OUT_SKU\",\"name\":\"FG WO $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$COMP\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null

ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta WO $T\"}" >/dev/null
PROD=$(uuid)
act sales save_product "{\"id\":\"$PROD\",\"code\":\"$COMP_SKU\",\"name\":\"Comp WO $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$COMP\",\"list_price_minor\":500}" >/dev/null
Q=$(uuid)
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$PROD\",\"qty\":6,\"unit_price_minor\":500}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
O=$(qry sales orders_list | jq -r "select(.quote_id==\"$Q\")|.id")
L=$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r .id | head -1)
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
for _ in $(seq 40); do
  R=$(res_sum "$L" "$COMP")
  [[ -n $R && $R != 0 ]] && break
  sleep 0.5
done
NEED=${R:-6}
act inventory post_movement "{\"kind\":\"issue\",\"item_id\":\"$COMP\",\"from_location_id\":\"$LOC\",\"qty\":$((10 - ${NEED%.*})),\"client_ref\":\"$(uuid)\"}" >/dev/null

REF="WO-T-$T"
LINES="[{\"sku\":\"$COMP_SKU\",\"qty\":$NEED,\"kind\":\"consume\"},{\"sku\":\"$OUT_SKU\",\"qty\":1,\"kind\":\"output\"}]"

act inventory post_work_order_stock_v1 "{\"ref\":\"$REF\",\"lines\":$LINES,\"sales_order_line_id\":\"$L\"}" >/dev/null
expect "consumes with only reserved stock left" "$(mv_consume "$REF" | cut -d. -f1)" "${NEED%.*}"
expect "reservation consumed" "$(res_sum "$L" "$COMP")" "0"
expect "reserved balance not negative" "$(qry inventory item_balances "{\"item_id\":\"$COMP\"}" | jq -s '[.[]|select((.reserved|tonumber? // 0) < 0)]|length')" "0"

# Same quantity reserved for another line: refuse.
COMP2_SKU="WO-C2-$T"
act inventory save_item "{\"sku\":\"$COMP2_SKU\",\"name\":\"Comp2 $T\",\"kind\":\"component\",\"uom\":\"un\"}" >/dev/null
COMP2=$(qry inventory stock_list "{\"q\":\"$COMP2_SKU\"}" | jq -r .id | head -1)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$COMP2\",\"to_location_id\":\"$LOC\",\"qty\":5,\"client_ref\":\"$(uuid)\"}" >/dev/null
PROD2=$(uuid)
act sales save_product "{\"id\":\"$PROD2\",\"code\":\"$COMP2_SKU\",\"name\":\"P2 $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$COMP2\",\"list_price_minor\":100}" >/dev/null
Q2=$(uuid)
act sales save_quote "{\"id\":\"$Q2\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q2\",\"line_no\":1,\"product_id\":\"$PROD2\",\"qty\":5,\"unit_price_minor\":100}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q2\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q2\"}" >/dev/null
O2=$(qry sales orders_list | jq -r "select(.quote_id==\"$Q2\")|.id")
L2=$(qry sales order_lines "{\"order_id\":\"$O2\"}" | jq -r .id | head -1)
act sales confirm_order "{\"order_id\":\"$O2\"}" >/dev/null
for _ in $(seq 40); do [[ $(res_sum "$L2" "$COMP2") != 0 ]] && break; sleep 0.5; done
BEFORE=$(qry inventory movements_recent '{"limit":200}' | jq -s 'length')
refused "stock reserved for another line is refused" act inventory post_work_order_stock_v1 "{\"ref\":\"WO-BAD-$T\",\"lines\":[{\"sku\":\"$COMP2_SKU\",\"qty\":5,\"kind\":\"consume\"}],\"sales_order_line_id\":\"$L\"}"
expect "refused: no new movements" "$(qry inventory movements_recent '{"limit":200}' | jq -s "length == $BEFORE")" "true"
expect "other line reservation still active" "$(res_sum "$L2" "$COMP2" | cut -d. -f1)" "5"

act inventory post_work_order_stock_v1 "{\"ref\":\"$REF\",\"lines\":$LINES,\"sales_order_line_id\":\"$L\"}" >/dev/null
expect "retry changes nothing" "$(mv_consume "$REF" | cut -d. -f1)" "${NEED%.*}"

# Using part of a reservation keeps the rest reserved (the other line holds 5).
act inventory post_work_order_stock_v1 "{\"ref\":\"WO-PART-$T\",\"lines\":[{\"sku\":\"$COMP2_SKU\",\"qty\":2,\"kind\":\"consume\"}],\"sales_order_line_id\":\"$L2\"}" >/dev/null
expect "the unused part stays reserved" "$(res_sum "$L2" "$COMP2" | cut -d. -f1)" "3"
expect "the balance matches the reservations" "$(qry inventory item_balances "{\"item_id\":\"$COMP2\"}" | jq -r 'select((.on_hand|tonumber)>0)|"\(.on_hand|tonumber) \(.reserved|tonumber)"')" "3 3"

# Stock another line reserved stays reserved when a line without a reservation uses the free part.
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$COMP2\",\"to_location_id\":\"$LOC\",\"qty\":4,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory post_work_order_stock_v1 "{\"ref\":\"WO-FREE-$T\",\"lines\":[{\"sku\":\"$COMP2_SKU\",\"qty\":4,\"kind\":\"consume\"}],\"sales_order_line_id\":\"$L\"}" >/dev/null
expect "the other line keeps its 3" "$(qry inventory item_balances "{\"item_id\":\"$COMP2\"}" | jq -r 'select((.on_hand|tonumber)>0)|"\(.on_hand|tonumber) \(.reserved|tonumber)"')" "3 3"

# Two locations: the reservation left over sits where the stock still is.
if [[ -n ${FLUTICS_PSQL:-} ]]; then
  sch=$(inv_schema); LOC2=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 2p)
  act inventory save_item "{\"sku\":\"WO-C3-$T\",\"name\":\"Comp3 $T\",\"kind\":\"component\",\"uom\":\"un\"}" >/dev/null
  C3=$(qry inventory stock_list "{\"q\":\"WO-C3-$T\"}" | jq -r .id | head -1); L3=$(uuid)
  for x in "$LOC 3" "$LOC2 7"; do set -- $x
    act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$C3\",\"to_location_id\":\"$1\",\"qty\":$2,\"client_ref\":\"$(uuid)\"}" >/dev/null
    $FLUTICS_PSQL -qc "insert into $sch.reservations (sales_order_line_id, sales_order_id, order_number, item_id, location_id, qty, status, revision, source_key) values ('$L3', '$O', 'T', '$C3', '$1', $2, 'active', 1, 'test:$L3:$1'); update $sch.stock_balances set reserved = $2 where item_id = '$C3' and location_id = '$1'"
  done
  act inventory post_work_order_stock_v1 "{\"ref\":\"WO-LOC-$T\",\"lines\":[{\"sku\":\"WO-C3-$T\",\"qty\":5,\"kind\":\"consume\"}],\"sales_order_line_id\":\"$L3\"}" >/dev/null
  expect "each location keeps exactly what is still there reserved" "$(qry inventory item_balances "{\"item_id\":\"$C3\"}" | jq -r '"\(.on_hand|tonumber) \(.reserved|tonumber)"' | sort | paste -sd,)" "2 2,3 3"
fi
finish
