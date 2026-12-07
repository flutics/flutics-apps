#!/usr/bin/env bash
# Behavior: a work order is created from a confirmed make line, moves through its stages, takes material from Inventory
# and time from the shop floor, freezes its real cost at completion, and feeds the "Em produção" stage of sales.order_overview.
# Run after publishing apps/inventory, billing, shipping, production and sales to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Producao $T\"}" >/dev/null
mk_item() { act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1 $T\",\"kind\":\"$2\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null; qry inventory stock_list | jq -r "select(.sku==\"$1-$T\")|.id" | head -1; }
set_cost() { # a purchase receipt sets the item's moving-average cost to the line price
  local sup=$(uuid) name="Forn Prod $T $RANDOM"
  act inventory save_supplier "{\"id\":\"$sup\",\"name\":\"$name\"}" >/dev/null
  act inventory save_supplier_item "{\"supplier_id\":\"$sup\",\"item_id\":\"$1\",\"supplier_sku\":\"X$T$RANDOM\",\"price_minor\":$2,\"moq\":1,\"pack_qty\":1}" >/dev/null
  act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$sup\"}" >/dev/null
  local d=$(qry inventory drafts_list | jq -r "select(.supplier==\"$name\")|.id" | head -1)
  local l=$(qry inventory draft_lines "{\"draft_id\":\"$d\"}" | jq -r .id | head -1)
  act inventory receive_draft_line "{\"line_id\":\"$l\",\"item_id\":\"$1\",\"qty\":20,\"location_id\":\"$LOC\"}" >/dev/null
}
# new_make_order <tag> <finished item> <qty> <price>: prints "<order_id> <line_id> <order_number>"
new_make_order() {
  local prod=$(uuid) q=$(uuid) ord
  act sales save_product "{\"id\":\"$prod\",\"code\":\"$1-$T\",\"name\":\"Prod $1 $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$2\",\"list_price_minor\":$4}" >/dev/null
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":$3,\"unit_price_minor\":$4}" >/dev/null
  act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
  act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
  ord=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
  act sales confirm_order "{\"order_id\":\"$ord\"}" >/dev/null
  echo "$ord $(qry sales order_lines "{\"order_id\":\"$ord\"}" | jq -r .id | head -1) $(qry sales orders_list | jq -r "select(.id==\"$ord\")|.number")"
}
ov() { qry sales order_overview "{\"order_id\":\"$1\"}" | jq -r "$2"; }
wo() { qry sales production_work_orders "{\"work_order_id\":\"$1\"}" | jq -r "$2"; }
cost() { qry sales production_cost "{\"work_order_id\":\"$1\"}" | jq -r "$2"; }
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; } # fails <app> <action> <args>

MAT=$(mk_item PM raw_material); set_cost "$MAT" 2000       # material costs 20,00 a unit
FIN=$(mk_item PF finished_good)
read O L N < <(new_make_order PF "$FIN" 10 9000)

# 1. the confirmed make line is waiting for a work order, and the overview says production is needed but not started
expect "make line listed without work order" "$(qry sales make_lines_without_work_order | jq -r "select(.line_id==\"$L\")|.line_id" | wc -l | tr -d ' ')" "1"
expect "overview: needs production, not produced" "$(ov "$O" '[.needs_production,.produced,.work_order_id]|join(",")')" "true,false,"

# 2. create the work order from the line; the same line cannot get a second open one
CR=$(uuid)
COMMON="\"title\":\"Prod PF $T\",\"product\":\"PF $T\",\"qty\":10,\"sales_order_ref\":\"$N\",\"sales_order_id\":\"$O\",\"sales_order_line_id\":\"$L\",\"customer\":\"Conta Producao $T\""
act production create_for_line_v1 "{$COMMON,\"client_ref\":\"$CR\"}" >/dev/null
W=$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L\")|.work_order_id")
expect "work order created with a number" "$(wo "$W" '.number|startswith("OP-")')" "true"
expect "starts planned" "$(wo "$W" '.stage')" "planejada"
expect "same client_ref is rejected" "$(fails production create_for_line_v1 "{$COMMON,\"client_ref\":\"$CR\"}")" "rejected"
expect "second open order for the line is rejected" "$(fails production create_for_line_v1 "{$COMMON,\"client_ref\":\"$(uuid)\"}")" "rejected"
expect "line no longer listed as waiting" "$(qry sales make_lines_without_work_order | jq -r "select(.line_id==\"$L\")|.line_id" | wc -l | tr -d ' ')" "0"
expect "overview links the work order" "$(ov "$O" '.work_order_stage')" "planejada"

# 3. stages only move forward, one step at a time
expect "cannot start before release" "$(fails production start_work_order "{\"id\":\"$W\"}")" "rejected"
expect "cannot send to QC before production" "$(fails production send_to_qc "{\"id\":\"$W\"}")" "rejected"
act production release_work_order "{\"id\":\"$W\"}" >/dev/null
expect "released" "$(wo "$W" '.stage')" "separacao"
act production start_work_order "{\"id\":\"$W\"}" >/dev/null
expect "in production with actual start" "$(wo "$W" '[.stage,(.actual_start!=null)]|join(",")')" "producao,true"
expect "cannot send to QC with no output reported" "$(fails production send_to_qc "{\"id\":\"$W\"}")" "rejected"
expect "cannot drag a line's order to done" "$(fails production move_work_order "{\"id\":\"$W\",\"stage\":\"concluida\"}")" "rejected"

# 4. time: 2h cutting (machine 90,00/h) + 3h assembly (labor 45,00/h); overhead 17,00 on every hour
act production log_time "{\"work_order_id\":\"$W\",\"resource_key\":\"cut\",\"hours\":2,\"client_ref\":\"$(uuid)\"}" >/dev/null
act production log_time "{\"work_order_id\":\"$W\",\"resource_key\":\"assembly\",\"hours\":3,\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "time entries copy the rates" "$(qry sales production_time "{\"work_order_id\":\"$W\"}" | jq -rs 'map("\(.resource_key):\(.kind):\(.rate_minor)")|sort|join(",")')" "assembly:labor:4500,cut:machine:9000"

# 5. material: the warehouse issues 3 units against the line; the cost is the item's cost at that moment
act inventory post_movement "{\"kind\":\"assembly_consume\",\"item_id\":\"$MAT\",\"from_location_id\":\"$LOC\",\"qty\":3,\"sales_order_line_id\":\"$L\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "consumed material and its cost" "$(qry sales production_materials "{\"work_order_id\":\"$W\"}" | jq -r 'select(.consumed_qty!=null)|"\(.consumed_qty|tonumber),\(.unit_cost_minor|tonumber)"')" "3,2000"

# 6. running cost: materials 3 x 2000 = 6000, labor 3 x 4500 = 13500, machine 2 x 9000 = 18000, overhead 5 x 1700 = 8500
expect "running materials" "$(cost "$W" '.materials_minor|tonumber')" "6000"
expect "running labor" "$(cost "$W" '.labor_minor|tonumber')" "13500"
expect "running machine" "$(cost "$W" '.machine_minor|tonumber')" "18000"
expect "running overhead" "$(cost "$W" '.overhead_minor|tonumber')" "8500"
expect "running total" "$(cost "$W" '.total_minor|tonumber')" "46000"
expect "no unit cost before output" "$(cost "$W" '.unit_cost_minor')" "null"
expect "not frozen yet" "$(cost "$W" '.frozen')" "false"

# 7. output, QC, completion: the stated material cost must match Inventory, then the cost is frozen
act production report_output "{\"id\":\"$W\",\"produced_qty\":10}" >/dev/null
act production send_to_qc "{\"id\":\"$W\"}" >/dev/null
expect "in QC" "$(wo "$W" '.stage')" "inspecao"
expect "completion with a wrong material cost is refused" "$(fails production complete_work_order "{\"id\":\"$W\",\"materials_cost_minor\":5999}")" "rejected"
act production complete_work_order "{\"id\":\"$W\",\"materials_cost_minor\":6000}" >/dev/null
expect "done with actual end" "$(wo "$W" '[.stage,(.actual_end!=null)]|join(",")')" "concluida,true"
expect "frozen total" "$(cost "$W" '[.frozen,.total_minor]|join(",")')" "true,46000"
expect "unit cost 46000 / 10" "$(cost "$W" '.unit_cost_minor|tonumber')" "4600"
expect "the progress export carries the frozen split" "$(wo "$W" '[.cost_total_minor,.unit_cost_minor]|join(",")')" "46000,4600"
expect "a completed order cannot be cancelled" "$(fails production cancel_work_order "{\"id\":\"$W\"}")" "rejected"
# later consumption on the line does not rewrite the frozen cost
act inventory post_movement "{\"kind\":\"assembly_consume\",\"item_id\":\"$MAT\",\"from_location_id\":\"$LOC\",\"qty\":1,\"sales_order_line_id\":\"$L\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "frozen cost unchanged by later movements" "$(cost "$W" '.total_minor|tonumber')" "46000"
expect "a completed order cannot be dragged back" "$(fails production move_work_order "{\"id\":\"$W\",\"stage\":\"producao\"}")" "rejected"
expect "nor cancelled by drag" "$(fails production move_work_order "{\"id\":\"$W\",\"stage\":\"cancelada\"}")" "rejected"

# 8. the overview's production stage reads the work order
expect "overview: produced with date" "$(ov "$O" '[.produced,(.produced_at!=null),.work_order_stage]|join(",")')" "true,true,concluida"

# 9. a cancelled work order frees the line for a new one
Q=$(new_make_order PG "$FIN" 4 9000); read O2 L2 N2 <<<"$Q"
act production create_for_line_v1 "{\"title\":\"Prod PG $T\",\"qty\":4,\"sales_order_ref\":\"$N2\",\"sales_order_id\":\"$O2\",\"sales_order_line_id\":\"$L2\",\"client_ref\":\"$(uuid)\"}" >/dev/null
W2=$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L2\")|.work_order_id")
act production cancel_work_order "{\"id\":\"$W2\"}" >/dev/null
expect "cancelled order is not listed" "$(qry sales production_work_orders | jq -r "select(.work_order_id==\"$W2\")|.work_order_id" | wc -l | tr -d ' ')" "0"
expect "line is waiting again" "$(qry sales make_lines_without_work_order | jq -r "select(.line_id==\"$L2\")|.line_id" | wc -l | tr -d ' ')" "1"
act production create_for_line_v1 "{\"title\":\"Prod PG $T bis\",\"qty\":4,\"sales_order_ref\":\"$N2\",\"sales_order_id\":\"$O2\",\"sales_order_line_id\":\"$L2\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "a new order for the line is accepted" "$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L2\")|.work_order_id" | wc -l | tr -d ' ')" "1"
finish
