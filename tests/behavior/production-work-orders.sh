#!/usr/bin/env bash
# Behavior: a work order is created from a confirmed make line, moves through its stages, takes material from Inventory
# and time from the shop floor, freezes its real cost at completion, and feeds the "Em produção" stage of sales.order_overview.
# Run after publishing apps/inventory, billing, shipping, production and sales to the local server.
# Section 13 logs in as alex@acme.test (only in sales and sales-manager) and casey@acme.test (finance); it is skipped when they cannot sign in.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Producao $T\"}" >/dev/null
mk_item() { act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1 $T\",\"kind\":\"$2\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null; qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$1-$T\")|.id" | head -1; }
set_cost() { # a purchase receipt sets the item's moving-average cost to the line price
  local sup=$(uuid) name="Forn Prod $T $RANDOM"
  act inventory save_supplier "{\"id\":\"$sup\",\"name\":\"$name\"}" >/dev/null
  act inventory save_supplier_item "{\"supplier_id\":\"$sup\",\"item_id\":\"$1\",\"supplier_sku\":\"X$T$RANDOM\",\"price_minor\":$2,\"moq\":1,\"pack_qty\":1}" >/dev/null
  act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$sup\"}" >/dev/null
  local d=$(qry inventory drafts_list | jq -r "select(.supplier==\"$name\")|.id" | head -1)
  local l=$(qry inventory draft_lines "{\"draft_id\":\"$d\"}" | jq -r .id | head -1)
  prep_draft_receive "$d"
  # The line orders 10 and receipts are capped by the tolerance, so the other 10 units arrive as a plain receipt.
  act inventory receive_draft_line "{\"line_id\":\"$l\",\"item_id\":\"$1\",\"qty\":10,\"location_id\":\"$LOC\"}" >/dev/null
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$1\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
}
# new_make_order <tag> <finished item> <qty> <price>: prints "<order_id> <line_id> <order_number>"
new_make_order() {
  local prod=$(uuid) q=$(uuid) ord
  act sales save_product "{\"id\":\"$prod\",\"code\":\"$1-$T\",\"name\":\"Prod $1 $T\",\"make_policy\":\"${5:-make}\",\"inventory_item_id\":\"$2\",\"list_price_minor\":$4}" >/dev/null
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
for _ in $(seq 40); do
  W0=$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L\")|.work_order_id" | head -1)
  [[ -n $W0 ]] && break
  sleep 0.5
done
[[ -n $W0 ]] && act production cancel_work_order "{\"id\":\"$W0\"}" >/dev/null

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

expect "each entry names the worker (the caller by default)" "$(qry production work_order_time_list "{\"work_order_id\":\"$W\"}" | jq -rs 'map(select(.worker!=null))|length')" "2"
expect "Sales shows the worker's name" "$(qry sales production_time "{\"work_order_id\":\"$W\"}" | jq -rs 'map(select(.worker_name!=null))|length')" "2"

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

# 7b. labor of the completed order reaches the margin: 13500 on the line's revenue 10 x 9000; machine (2h x 9000) and production overhead (5h x 1700) are their own metric
MONTH=$(date +%Y-%m-01); NEXT=$(date -d "$MONTH +1 month" +%F)
act sales refresh_line_facts '{}' >/dev/null
LF=$(run query sales metrics.query --args "{\"metrics\":[\"revenue\",\"cogs\",\"freight\",\"taxes\",\"labor\",\"machine_costs\",\"gross_profit\"],\"where\":{\"product_code\":\"PF-$T\"},\"time\":{\"from\":\"$MONTH\",\"to\":\"$NEXT\",\"grain\":\"month\"}}" | jq -c '.rows[0]')
expect "labor metric = frozen labor cost" "$(jq -r '.labor|tonumber' <<<"$LF")" "13500"
expect "machine metric = frozen machine + production overhead" "$(jq -r '.machine_costs|tonumber' <<<"$LF")" "26500"
expect "gross profit subtracts labor" "$(jq -r '[.revenue,.cogs,.freight,.taxes,.labor,.gross_profit]|map(tonumber)|.[0]-.[1]-.[2]-.[3]-.[4]==.[5]' <<<"$LF")" "true"

# 8. the overview's production stage reads the work order
expect "overview: produced with date" "$(ov "$O" '[.produced,(.produced_at!=null),.work_order_stage]|join(",")')" "true,true,concluida"

# 9. a cancelled work order frees the line for a new one
Q=$(new_make_order PG "$(mk_item PG finished_good)" 4 9000); read O2 L2 N2 <<<"$Q"
act production create_for_line_v1 "{\"title\":\"Prod PG $T\",\"qty\":4,\"sales_order_ref\":\"$N2\",\"sales_order_id\":\"$O2\",\"sales_order_line_id\":\"$L2\",\"client_ref\":\"$(uuid)\"}" >/dev/null
W2=$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L2\")|.work_order_id")
act production cancel_work_order "{\"id\":\"$W2\"}" >/dev/null
expect "cancelled order is not listed" "$(qry sales production_work_orders | jq -r "select(.work_order_id==\"$W2\")|.work_order_id" | wc -l | tr -d ' ')" "0"
expect "line is waiting again" "$(qry sales make_lines_without_work_order | jq -r "select(.line_id==\"$L2\")|.line_id" | wc -l | tr -d ' ')" "1"
act production create_for_line_v1 "{\"title\":\"Prod PG $T bis\",\"qty\":4,\"sales_order_ref\":\"$N2\",\"sales_order_id\":\"$O2\",\"sales_order_line_id\":\"$L2\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "a new order for the line is accepted" "$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L2\")|.work_order_id" | wc -l | tr -d ' ')" "1"
act sales refresh_line_facts '{}' >/dev/null
expect "a row exists for the order still in production" "$(run query sales metrics.query --args "{\"metrics\":[\"revenue\"],\"where\":{\"product_code\":\"PG-$T\"},\"time\":{\"from\":\"$MONTH\",\"to\":\"$NEXT\",\"grain\":\"month\"}}" | jq -r '.rows|length')" "1"
expect "an order still in production adds no labor to the margin" "$(run query sales metrics.query --args "{\"metrics\":[\"labor\"],\"where\":{\"product_code\":\"PG-$T\"},\"time\":{\"from\":\"$MONTH\",\"to\":\"$NEXT\",\"grain\":\"month\"}}" | jq -r '(.rows[0].labor // 0)|tonumber')" "0"

# 10. delivery of a make line issues the finished good the work order produced, never one of its materials
PHI=$(mk_item PH finished_good)
read O3 L3 N3 < <(new_make_order PH "$PHI" 5 9000)
act inventory post_movement "{\"kind\":\"assembly_output\",\"item_id\":\"$PHI\",\"to_location_id\":\"$LOC\",\"qty\":5,\"sales_order_line_id\":\"$L3\",\"client_ref\":\"$(uuid)\"}" >/dev/null
fin_qty() { qry inventory stock_list '{"limit":200}' | jq -r "select(.id==\"$PHI\")|.on_hand"; }
expect "make line resolves to the produced finished good" "$(qry sales line_finished_item "{\"line_id\":\"$L3\"}" | jq -r .item_id)" "$PHI"
BEFORE=$(fin_qty)
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$O3\",\"revision\":0,\"source_key\":\"dlv:$L3:$(uuid)\",\"payload\":[{\"sales_order_line_id\":\"$L3\",\"item_id\":\"$(qry sales line_finished_item "{\"line_id\":\"$L3\"}" | jq -r .item_id)\",\"qty\":5}]}" >/dev/null
expect "delivery lowers the finished good stock" "$(( ${BEFORE%.*} - $(fin_qty | cut -d. -f1) ))" "5"
read OB LB NB < <(new_make_order PB "$(mk_item PB finished_good)" 2 9000 resell)
expect "a line that is not make has no finished item" "$(qry sales line_finished_item "{\"line_id\":\"$LB\"}" | wc -l | tr -d ' ')" "0"

# 11. a board-created work order needs a quantity, and can then be taken to done
expect "board create without qty is rejected" "$(fails production create_work_order "{\"title\":\"Board $T\",\"client_ref\":\"$(uuid)\"}")" "rejected"
expect "board create with qty 0 is rejected" "$(fails production create_work_order "{\"title\":\"Board $T\",\"qty\":0,\"client_ref\":\"$(uuid)\"}")" "rejected"
BC=$(uuid)
act production create_work_order "{\"title\":\"Board $T\",\"qty\":3,\"client_ref\":\"$BC\"}" >/dev/null
WB=$(qry production work_orders_list '{"limit":500}' | jq -r "select(.title==\"Board $T\")|.id")
expect "board order keeps its qty" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$WB\")|.qty")" "3"
for s in release_work_order start_work_order; do act production $s "{\"id\":\"$WB\"}" >/dev/null; done
act production report_output "{\"id\":\"$WB\",\"produced_qty\":3}" >/dev/null
act production send_to_qc "{\"id\":\"$WB\"}" >/dev/null
act production complete_work_order "{\"id\":\"$WB\",\"materials_cost_minor\":0}" >/dev/null
expect "board order completes" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$WB\")|.stage")" "concluida"

# 12. the cost freeze: no hours after completion; intake stores the order and line ids
expect "hours cannot be logged after the cost is frozen" "$(fails production log_time "{\"work_order_id\":\"$WB\",\"resource_key\":\"cut\",\"hours\":1,\"client_ref\":\"$(uuid)\"}")" "rejected"
read O4 L4 N4 < <(new_make_order PI "$(mk_item PI finished_good)" 6 9000)
IC=$(uuid)
INTAKE="\"title\":\"Intake $T\",\"qty\":6,\"sales_order_ref\":\"$N4\",\"sales_order_id\":\"$O4\",\"sales_order_line_id\":\"$L4\""
act production intake_order_v1 "{$INTAKE,\"client_ref\":\"$IC\"}" >/dev/null
W4=$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L4\")|.work_order_id")
expect "intake stores order and line ids" "$(wo "$W4" '[.sales_order_id,.sales_order_line_id,.qty]|join(",")')" "$O4,$L4,6"
expect "line is no longer waiting for a work order" "$(qry sales make_lines_without_work_order | jq -r "select(.line_id==\"$L4\")|.line_id" | wc -l | tr -d ' ')" "0"
expect "a second intake for the line is rejected" "$(fails production intake_order_v1 "{$INTAKE,\"client_ref\":\"$(uuid)\"}")" "rejected"
expect "intake without the line id is rejected" "$(fails production intake_order_v1 "{\"title\":\"x\",\"qty\":1,\"sales_order_ref\":\"$N4\",\"sales_order_id\":\"$O4\",\"client_ref\":\"$(uuid)\"}")" "rejected"
expect "intake without qty is rejected" "$(fails production intake_order_v1 "{\"title\":\"x\",\"sales_order_ref\":\"$N4\",\"sales_order_id\":\"$O4\",\"sales_order_line_id\":\"$(uuid)\",\"client_ref\":\"$(uuid)\"}")" "rejected"

# 12b. cost capture is race-safe: a consumption and the completion of the same line wait for each other.
# Needs direct database access to hold the lock key like a transaction in flight would (FLUTICS_PSQL, a psql command); skipped without it.
# The core gives a waiting action 2s (lock_timeout), so each hold is shorter than that; the wait is seen as an ungranted advisory lock request in the database.
if [[ -n ${FLUTICS_PSQL:-} ]]; then
  read O5 L5 N5 < <(new_make_order PJ "$(mk_item PJ finished_good)" 2 9000)
  act production create_for_line_v1 "{\"title\":\"Prod PJ $T\",\"qty\":2,\"sales_order_ref\":\"$N5\",\"sales_order_id\":\"$O5\",\"sales_order_line_id\":\"$L5\",\"client_ref\":\"$(uuid)\"}" >/dev/null
  W5=$(qry sales production_work_orders | jq -r "select(.sales_order_line_id==\"$L5\")|.work_order_id")
  for s in release_work_order start_work_order; do act production $s "{\"id\":\"$W5\"}" >/dev/null; done
  mv5() { act inventory post_movement "{\"kind\":\"assembly_consume\",\"item_id\":\"$MAT\",\"from_location_id\":\"$LOC\",\"qty\":1,\"sales_order_line_id\":\"$L5\",\"client_ref\":\"$(uuid)\"}" >/dev/null; }
  mat5() { qry sales production_materials "{\"work_order_id\":\"$W5\"}" | jq -r 'select(.consumed_qty!=null)|.consumed_qty|tonumber'; }
  blocked() { local i; for i in $(seq 8); do [[ $($FLUTICS_PSQL -Atc "select count(*) from pg_locks where locktype='advisory' and not granted") == 1 ]] && { echo waiting; return; }; sleep 0.1; done; }
  hold() { $FLUTICS_PSQL -c "select pg_advisory_lock$1(hashtextextended('$L5', 0)); select pg_sleep(1.8)" >/dev/null; } # $1: "" exclusive, _shared
  hold "" & HP=$!; sleep 0.4
  mv5 & MP=$!
  expect "a consumption waits while completion holds the line" "$(blocked)" "waiting"
  wait $HP $MP
  expect "the waiting consumption lands once the lock is free" "$(mat5)" "1"
  act production report_output "{\"id\":\"$W5\",\"produced_qty\":2}" >/dev/null
  act production send_to_qc "{\"id\":\"$W5\"}" >/dev/null
  hold _shared & HP=$!; sleep 0.4
  act production complete_work_order "{\"id\":\"$W5\",\"materials_cost_minor\":2000}" >/dev/null & CP=$!
  expect "completion waits for a consumption in flight" "$(blocked)" "waiting"
  wait $HP $CP
  expect "completion proceeds when the movement is done" "$(wo "$W5" '.stage')" "concluida"
else
  echo "skip: FLUTICS_PSQL is not set (cost-capture race)"
fi

# 13. Sales sees status and dates, not cost or amounts; finance and production keep the full row
# The section needs alex in sales and casey in finance, which the demo seed does not give them; add the memberships for the run and remove only what was added. Skipped without FLUTICS_PSQL.
ADDED=()
grant() { # grant <email> <group>
  local q="from flutics.groups g join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$FLUTICS_WORKSPACE', flutics.users u where u.email = '$1' and g.slug = '$2'"
  [[ $($FLUTICS_PSQL -Atc "select count(*) from flutics.group_members gm join flutics.groups g on g.id = gm.group_id join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$FLUTICS_WORKSPACE' join flutics.users u on u.id = gm.user_id where u.email = '$1' and g.slug = '$2'") == 0 ]] || return 0
  $FLUTICS_PSQL -c "insert into flutics.group_members(group_id, user_id, org_id) select g.id, u.id, g.org_id $q" >/dev/null && ADDED+=("$1:$2")
}
revoke() {
  local m
  for m in "${ADDED[@]}"; do
    $FLUTICS_PSQL -c "delete from flutics.group_members gm using flutics.groups g, flutics.users u, flutics.workspaces w where gm.group_id = g.id and gm.user_id = u.id and g.workspace_id = w.id and w.slug = '$FLUTICS_WORKSPACE' and u.email = '${m%%:*}' and g.slug = '${m##*:}'" >/dev/null
  done
}
trap revoke EXIT
if [[ -n ${FLUTICS_PSQL:-} ]]; then grant alex@acme.test sales; grant alex@acme.test sales-manager; grant casey@acme.test finance; fi
expect "production sees the frozen cost through Sales" "$(cost "$W" '.total_minor|tonumber')" "46000"
if [[ -z ${FLUTICS_PSQL:-} ]]; then
  echo "skip: FLUTICS_PSQL is not set (needs alex in sales and casey in finance)"
elif FLUTICS_EMAIL=alex@acme.test login; then
  export FLUTICS_EMAIL=alex@acme.test
  expect "sales sees the work order stage and dates" "$(wo "$W" '[.stage,(.actual_end!=null),(.planned_end!=null or .due_date==null)]|join(",")')" "concluida,true,true"
  expect "sales gets no frozen cost" "$(wo "$W" '[.cost_total_minor,.unit_cost_minor]|join(",")')" ","
  expect "sales gets no cost breakdown" "$(qry sales production_cost "{\"work_order_id\":\"$W\"}" | wc -l | tr -d ' ')" "0"
  expect "sales cannot read the raw work orders" "$(qry production work_orders_list '{"limit":500}' | wc -l | tr -d ' ')" "0"
  expect "sales cannot read the cost export" "$(qry production work_order_cost "{\"work_order_id\":\"$W\"}" | wc -l | tr -d ' ')" "0"
  expect "sales cannot create or move work orders" "$(fails production move_work_order "{\"id\":\"$W4\",\"stage\":\"separacao\"}")" "rejected"
  export FLUTICS_EMAIL=casey@acme.test; login
  expect "finance reads the raw work order" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$W\")|.id" | wc -l | tr -d ' ')" "1"
  export FLUTICS_EMAIL=admin@acme.test; login
else
  echo "skip: alex@acme.test cannot sign in"
fi
finish
