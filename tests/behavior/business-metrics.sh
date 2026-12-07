#!/usr/bin/env bash
# Behavior: "profit per product per state" from the governed metrics (sales `semantic:`), with known numbers.
# Run after publishing apps/marketing, shipping, inventory and sales to the local server.
# Optional: FLUTICS_LIMITED_EMAIL (a user without the finance group, same password) checks that profit is refused for them.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ST="Z$T"                      # a state no other data uses, so every number below is exact
MONTH=$(date +%Y-%m-01)
NEXT=$(date -d "$MONTH +1 month" +%F)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Metricas $T\"}" >/dev/null
act sales save_address "{\"id\":\"$(uuid)\",\"account_id\":\"$ACC\",\"kind\":\"shipping\",\"city\":\"Cidade $T\",\"region\":\"$ST\",\"is_default\":true}" >/dev/null

mk_item() { act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1 $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null; qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$1-$T\")|.id" | head -1; }
set_cost() { # item cost via a purchase receipt (moving-average cost)
  local sup=$(uuid) name="Forn MT $T $RANDOM"
  act inventory save_supplier "{\"id\":\"$sup\",\"name\":\"$name\"}" >/dev/null
  act inventory save_supplier_item "{\"supplier_id\":\"$sup\",\"item_id\":\"$1\",\"supplier_sku\":\"X$T$RANDOM\",\"price_minor\":$2,\"moq\":1,\"pack_qty\":1}" >/dev/null
  act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$sup\"}" >/dev/null
  local d=$(qry inventory drafts_list | jq -r "select(.supplier==\"$name\")|.id" | head -1)
  local l=$(qry inventory draft_lines "{\"draft_id\":\"$d\"}" | jq -r .id | head -1)
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$1\",\"to_location_id\":\"$LOC\",\"qty\":4,\"client_ref\":\"$(uuid)\"}" >/dev/null
  act inventory receive_draft_line "{\"line_id\":\"$l\",\"item_id\":\"$1\",\"qty\":4,\"location_id\":\"$LOC\"}" >/dev/null
}
# new_order <tag> <item> <qty> <price> <tax>: prints "<order_id> <line_id> <product_code>" of a confirmed order
new_order() {
  local prod=$(uuid) q=$(uuid) ord
  act sales save_product "{\"id\":\"$prod\",\"code\":\"$1-$T\",\"name\":\"Prod $1 $T\",\"family\":\"Cat $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$2\",\"list_price_minor\":$4}" >/dev/null
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":$3,\"unit_price_minor\":$4,\"tax_minor\":$5}" >/dev/null
  act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
  act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
  ord=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
  act sales confirm_order "{\"order_id\":\"$ord\"}" >/dev/null
  echo "$ord $(qry sales order_lines "{\"order_id\":\"$ord\"}" | jq -r .id | head -1) $1-$T"
}
# metric <name...> -- <extra jq-free request fields as JSON>: prints the rows of metrics.query
mq() { run query sales metrics.query --args "$1" | jq -c '.rows[]'; }
RANGE="\"time\":{\"from\":\"$MONTH\",\"to\":\"$NEXT\",\"grain\":\"month\"}"
# sum a column of the rows for this test's state
tot() { jq -s "[.[]|.$1|tonumber]|add // 0"; }

# Two products in one state. A: 2 x 5000, cost 1000, tax 300. B: 1 x 3000, cost 700, tax 100.
A=$(mk_item MA); set_cost "$A" 1000
B=$(mk_item MB); set_cost "$B" 700
read OA LA PA < <(new_order MA "$A" 2 5000 300)
read OB LB PB < <(new_order MB "$B" 1 3000 100)
# Freight: 500 on A's line (one shipment, one line)
S1=$(uuid); act shipping create_shipment "{\"client_ref\":\"$S1\",\"title\":\"Rem MT $T\"}" >/dev/null
SID=$(qry shipping shipments_list | jq -r "select(.title==\"Rem MT $T\")|.id" | head -1)
act shipping update_shipment "{\"id\":\"$SID\",\"freight_minor\":500}" >/dev/null
act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$SID\",\"sales_order_line_id\":\"$LA\",\"qty\":2,\"amount_minor\":10000}" >/dev/null

act sales refresh_line_facts '{}' >/dev/null
act sales refresh_line_facts '{}' >/dev/null   # idempotent: a second rebuild does not duplicate
ALL="\"metrics\":[\"revenue\",\"cogs\",\"freight\",\"taxes\",\"gross_profit\",\"order_count\",\"units\"],\"where\":{\"state\":\"$ST\"},$RANGE"
expect "revenue in the state" "$(mq "{$ALL}" | tot revenue)" "13000"
expect "COGS = qty x unit cost" "$(mq "{$ALL}" | tot cogs)" "2700"
expect "freight from the shipment line split" "$(mq "{$ALL}" | tot freight)" "500"
expect "taxes from the line estimates" "$(mq "{$ALL}" | tot taxes)" "400"
expect "gross profit = revenue - cogs - freight - taxes" "$(mq "{$ALL}" | tot gross_profit)" "9400"
expect "order count" "$(mq "{$ALL}" | tot order_count)" "2"
expect "units" "$(mq "{$ALL}" | tot units)" "3"
RATIOS="\"metrics\":[\"avg_selling_price\",\"aov\",\"gross_margin_pct\"],\"where\":{\"state\":\"$ST\"},$RANGE"
expect "average selling price = 13000 / 3 units" "$(mq "{$RATIOS}" | jq -r '.avg_selling_price|floor')" "4333"
expect "AOV = 13000 / 2 orders" "$(mq "{$RATIOS}" | jq -r '.aov')" "6500"
expect "margin = 9400 / 13000" "$(mq "{$RATIOS}" | jq -r '.gross_margin_pct*1000|round')" "723"

# Profit per product per state: one row per product, and the rows add up to the state's total
PPS="\"metrics\":[\"revenue\",\"gross_profit\"],\"group_by\":[\"product_code\",\"state\"],\"where\":{\"state\":\"$ST\"},$RANGE"
expect "two rows (one per product) in the state" "$(mq "{$PPS}" | wc -l)" "2"
expect "product A profit: 10000 - 2000 - 500 - 300" "$(mq "{$PPS}" | jq -r "select(.product_code==\"$PA\")|.gross_profit")" "7200"
expect "product B profit: 3000 - 700 - 100" "$(mq "{$PPS}" | jq -r "select(.product_code==\"$PB\")|.gross_profit")" "2200"
expect "per-product rows sum to the state total" "$(mq "{$PPS}" | tot gross_profit)" "9400"

# Allocated costs: rows written by the cost rules add up exactly to their pools; contribution = gross - CAC
for r in cac_by_revenue fixed_by_revenue overhead_by_revenue; do
  act sales metrics.cost_run "{\"period\":\"$MONTH\",\"rule\":\"$r\"}" >/dev/null
done
MON="$RANGE"
tm() { mq "{\"metrics\":[\"$1\"],$MON}" | tot "$1"; }
expect "marketing spend exists, so the check below is not 0 = 0" "$([[ $(tm marketing_spend) -gt 0 ]] && echo yes)" "yes"
expect "CAC allocated = marketing spend of the month" "$(tm cac_spend)" "$(tm marketing_spend)"
expect "fixed costs allocated = fixed costs entered" "$(tm fixed_costs)" "$(tm fixed_pool)"
expect "overhead allocated = overhead entered" "$(tm overhead_costs)" "$(tm overhead_pool)"
CP=$(mq "{\"metrics\":[\"gross_profit\",\"cac_spend\",\"contribution_profit\"],\"where\":{\"state\":\"$ST\"},$MON}")
expect "contribution profit = gross profit - CAC" "$(echo "$CP" | jq -r '.contribution_profit == (.gross_profit - .cac_spend)')" "true"

# Row-level security: a user outside finance is refused instead of seeing a partial profit
if [[ -n "${FLUTICS_LIMITED_EMAIL:-}" ]]; then
  export FLUTICS_CONFIG_DIR=$(mktemp -d)
  "$FLUTICS_CLI" login --url "$FLUTICS_URL" --email "$FLUTICS_LIMITED_EMAIL" --password-stdin < "$FLUTICS_PASSWORD_FILE" >/dev/null 2>&1
  out=$("$FLUTICS_CLI" query sales metrics.query --args "{\"metrics\":[\"gross_profit\"],$RANGE}" 2>&1 || true)
  expect "non-finance user is refused gross_profit" "$([[ $out == *'"rows"'* ]] && echo shown || echo refused)" "refused"
  rm -rf "$FLUTICS_CONFIG_DIR"
fi
finish
