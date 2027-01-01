#!/usr/bin/env bash
# Behavior: clear sample data keeps real rows (D6); invoice import carries product code (D5); non-lighting segment (D7).
# Run after publishing apps/sales and apps/billing to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)

echo "== D5 order lines offered for invoicing carry the product code"
BAD=$(qry billing sales_order_lines_import | jq -r 'select(.product_id != null and .product_code == null)|.sales_order_line_id' | wc -l)
expect "lines with a product but no code" "$BAD" "0"
expect "lines checked" "$([[ $(qry billing sales_order_lines_import | wc -l) -gt 0 ]] && echo yes || echo no)" "yes"
echo "== D7 a food-service customer can be saved with its own segment"
REAL="Cliente Real $T"; RID=$(uuid)
act sales save_account "{\"id\":\"$RID\",\"legal_name\":\"$REAL\",\"segment\":\"food_service\"}" >/dev/null
expect "segment stored" "$(qry sales accounts_list | jq -r "select(.legal_name==\"$REAL\")|.segment")" "food_service"

MONTH=$(date +%Y-%m-01)
NEXT=$(date -d "$MONTH +1 month" +%F)
mq() { run query sales metrics.query --args "$1" | jq -c '.rows[]'; }
tot() { jq -s "[.[]|.$1|tonumber]|add // 0"; }
RANGE="\"time\":{\"from\":\"$MONTH\",\"to\":\"$NEXT\",\"grain\":\"month\"}"

echo "== D6 clear sample data deletes only the seeded rows"
FIN=$(qry sales can_manage_costs | jq -r '.allowed' | head -1)
REAL_AMT=123456
act sales seed_sample_data '{}' >/dev/null
expect "sample account present after seeding" "$(qry sales accounts_list | jq -r 'select(.legal_name=="Hotel Serra Azul Ltda")|.legal_name' | head -1)" "Hotel Serra Azul Ltda"
if [[ "$FIN" == "true" ]]; then
  FC=$(qry sales fixed_costs_month "{\"period\":\"$MONTH\"}" | jq -s 'length')
  expect "demo fixed costs seeded for current month" "$([[ $FC -ge 2 ]] && echo yes || echo no)" "yes"
  expect "demo fixed cost label" "$(qry sales fixed_costs_month "{\"period\":\"$MONTH\"}" | jq -r 'select(.label=="Aluguel e energia")|.label' | head -1)" "Aluguel e energia"
  REAL_COST="f1660000-0000-4000-8000-000000000001"
  act sales save_fixed_cost "{\"id\":\"$REAL_COST\",\"period\":\"$MONTH\",\"kind\":\"fixed\",\"label\":\"Custo real $T\",\"amount_minor\":$REAL_AMT}" >/dev/null
  for r in fixed_by_revenue overhead_by_revenue; do act sales metrics.cost_run "{\"period\":\"$MONTH\",\"rule\":\"$r\"}" >/dev/null; done
else
  echo "skip: test user lacks finance group (fixed_costs / save_fixed_cost)"
fi
act sales clear_sample_data '{}' >/dev/null
expect "sample account gone" "$(qry sales accounts_list | jq -r 'select(.legal_name=="Hotel Serra Azul Ltda")|.legal_name' | head -1)" ""
expect "real account kept" "$(qry sales accounts_list | jq -r "select(.legal_name==\"$REAL\")|.legal_name")" "$REAL"
if [[ "$FIN" == "true" ]]; then
  expect "manual fixed cost kept" "$(qry sales fixed_costs_month "{\"period\":\"$MONTH\"}" | jq -r "select(.label==\"Custo real $T\")|.label")" "Custo real $T"
  expect "demo fixed label gone" "$(qry sales fixed_costs_month "{\"period\":\"$MONTH\"}" | jq -r 'select(.label=="Aluguel e energia")|.label' | head -1)" ""
  expect "demo overhead label gone" "$(qry sales fixed_costs_month "{\"period\":\"$MONTH\"}" | jq -r 'select(.label=="Administrativo e contabilidade")|.label' | head -1)" ""
  POOLS="\"metrics\":[\"fixed_pool\",\"overhead_pool\",\"fixed_costs\",\"overhead_costs\"],$RANGE"
  expect "fixed pool matches only the manual cost" "$(mq "{$POOLS}" | tot fixed_pool)" "$REAL_AMT"
  expect "overhead pool empty after clear" "$(mq "{$POOLS}" | tot overhead_pool)" "0"
  expect "no leftover demo fixed allocation" "$(mq "{$POOLS}" | tot fixed_costs)" "0"
  expect "no leftover demo overhead allocation" "$(mq "{$POOLS}" | tot overhead_costs)" "0"
fi

finish
