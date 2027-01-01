#!/usr/bin/env bash
# Behavior: work orders created on order confirm snapshot the Sales BOM and post stock on completion.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"BOM Chain $T\"}" >/dev/null

mk_item() {
  act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1\",\"kind\":\"$2\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
  qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$1-$T\")|.id" | head -1
}
COMP=$(mk_item CP raw_material)
FIN=$(mk_item FG finished_good)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$COMP\",\"to_location_id\":\"$LOC\",\"qty\":50,\"client_ref\":\"$(uuid)\"}" >/dev/null

PROD=$(uuid)
act sales save_product "{\"id\":\"$PROD\",\"code\":\"MK-$T\",\"name\":\"Make $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$FIN\",\"list_price_minor\":50000,\"bom_revision\":1}" >/dev/null
act sales save_bom_line "{\"id\":\"$(uuid)\",\"product_id\":\"$PROD\",\"component_item_id\":\"$COMP\",\"qty_per\":2,\"uom\":\"un\",\"revision\":1}" >/dev/null

Q=$(uuid)
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$PROD\",\"qty\":3,\"unit_price_minor\":50000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
O=$(qry sales orders_list | jq -r "select(.quote_id==\"$Q\")|.id")
L=$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r .id | head -1)

act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
for _ in $(seq 40); do
  W=$(qry production work_orders_list '{"limit":200}' | jq -r "select(.sales_order_line_id==\"$L\")|.id" | head -1)
  [[ -n $W ]] && break
  sleep 0.5
done
expect "work order auto-created on confirm" "$([[ -n $W ]] && echo yes)" "yes"
expect "bom snapshot has component sku" "$(qry production work_orders_list '{"limit":200}' | jq -r "select(.id==\"$W\")|.bom.components[0].sku")" "CP-$T"

# Only the units reserved for this very order are left: the work order must still be able to use them.
act inventory post_movement "{\"kind\":\"issue\",\"item_id\":\"$COMP\",\"from_location_id\":\"$LOC\",\"qty\":44,\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "nothing but the reserved parts is left" "$(qry inventory item_balances "{\"item_id\":\"$COMP\"}" | jq -r 'select((.on_hand|tonumber)>0)|"\(.on_hand|tonumber) \(.reserved|tonumber)"')" "6 6"
expect "the materials list shows them as available" "$(qry production bom_stock "{\"work_order_id\":\"$W\"}" | jq -r "select(.sku==\"CP-$T\")|.available|tonumber")" "6"

act production release_work_order "{\"id\":\"$W\"}" >/dev/null
act production start_work_order "{\"id\":\"$W\"}" >/dev/null
act production report_output "{\"id\":\"$W\",\"produced_qty\":3}" >/dev/null
act production send_to_qc "{\"id\":\"$W\"}" >/dev/null
LINES=$(qry production work_orders_list '{"limit":200}' | jq -c --arg id "$W" --argjson pq 3 '
  select(.id == $id) | .bom as $b
  | (($b.components // []) | map(select(.sku != null and .sku != "") | {sku: .sku, qty: ((.qty | tonumber) * $pq), kind: "consume"}))
    + (if ($b.sku // "" | length) > 0 then [{sku: $b.sku, qty: $pq, kind: "output"}] else [] end)')
act inventory post_work_order_stock_v1 "{\"ref\":\"$W\",\"lines\":$LINES,\"sales_order_line_id\":\"$L\"}" >/dev/null
MAT=$(qry production work_order_cost "{\"work_order_id\":\"$W\"}" | jq -r '.materials_minor|tonumber')
act production complete_work_order "{\"id\":\"$W\",\"materials_cost_minor\":$MAT}" >/dev/null

expect "stock synced at completion" "$(qry production work_orders_list '{"limit":200}' | jq -r "select(.id==\"$W\")|.stock_synced_at!=null")" "true"
expect "assembly consume on line" "$(qry inventory movements_recent '{"limit":200}' | jq -r "select(.reason==\"OP $W\" and .kind==\"assembly_consume\")|.qty|tonumber" | head -1)" "6"
expect "the order's reservation was used up" "$(qry inventory item_balances "{\"item_id\":\"$COMP\"}" | jq -s 'map(.reserved|tonumber)|add // 0')" "0"
expect "finished output" "$(qry inventory movements_recent '{"limit":200}' | jq -r "select(.reason==\"OP $W\" and .kind==\"assembly_output\")|.qty|tonumber" | head -1)" "3"

finish
