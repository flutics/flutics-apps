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

echo "== D6 clear sample data deletes only the seeded rows"
act sales seed_sample_data '{}' >/dev/null
expect "sample account present after seeding" "$(qry sales accounts_list | jq -r 'select(.legal_name=="Hotel Serra Azul Ltda")|.legal_name' | head -1)" "Hotel Serra Azul Ltda"
act sales clear_sample_data '{}' >/dev/null
expect "sample account gone" "$(qry sales accounts_list | jq -r 'select(.legal_name=="Hotel Serra Azul Ltda")|.legal_name' | head -1)" ""
expect "real account kept" "$(qry sales accounts_list | jq -r "select(.legal_name==\"$REAL\")|.legal_name")" "$REAL"

finish
