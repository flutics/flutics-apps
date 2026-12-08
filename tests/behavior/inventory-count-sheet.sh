#!/usr/bin/env bash
# Behavior: a count sheet posts one count per line that differs from the stock, all or nothing (gap 6).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
mk() { act inventory save_item "{\"sku\":\"$1\",\"name\":\"Contagem $1\",\"kind\":\"component\",\"uom\":\"un\"}" >/dev/null; qry inventory stock_list "{\"q\":\"$1\"}" | jq -r .id | head -1; }
A=$(mk "CA-$T"); B=$(mk "CB-$T"); C=$(mk "CC-$T")
for pair in "$A:10" "$B:4" "$C:6"; do
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"${pair%%:*}\",\"to_location_id\":\"$LOC\",\"qty\":${pair##*:},\"client_ref\":\"$(uuid)\"}" >/dev/null
done
onhand() { qry inventory count_sheet_lines "{\"location_id\":\"$LOC\",\"q\":\"$1-$T\"}" | jq -r '.on_hand | tonumber'; }
expect "the sheet lists the stock at the location" "$(onhand CA)" "10"
sheet() { act inventory post_count_sheet "{\"location_id\":\"$LOC\",\"reason\":\"Inventario $T\",\"lines\":$1,\"client_ref\":\"${2:-$(uuid)}\"}"; }
REF=$(uuid)
sheet "[{\"item_id\":\"$A\",\"qty\":7},{\"item_id\":\"$B\",\"qty\":0},{\"item_id\":\"$C\",\"qty\":6}]" "$REF" >/dev/null
expect "a counted line sets the balance" "$(onhand CA)" "7"
expect "a counted zero clears the balance" "$(onhand CB)" "0"
expect "an unchanged line stays" "$(onhand CC)" "6"
expect "only differing lines post movements" "$(qry inventory movements_recent '{"limit":200}' | jq -r "select(.reason==\"Inventario $T\")|.sku" | sort | tr '\n' ' ')" "CA-$T CB-$T "
expect "the sheet records lines and changes" "$(qry inventory count_sheets_recent | jq -r "select(.reason==\"Inventario $T\")|\"\(.lines)/\(.changed)\"")" "3/2"
refused "the same client_ref counts once" sheet "[{\"item_id\":\"$A\",\"qty\":1}]" "$REF"
expect "a repeated sheet changed nothing" "$(onhand CA)" "7"
refused "a bad line posts nothing" sheet "[{\"item_id\":\"$C\",\"qty\":1},{\"item_id\":\"$(uuid)\",\"qty\":1}]"
expect "the good line of a refused sheet did not post" "$(onhand CC)" "6"
refused "a negative count is refused" sheet "[{\"item_id\":\"$A\",\"qty\":-1}]"
refused "an empty sheet is refused" sheet "[]"
refused "a sheet needs a reason" act inventory post_count_sheet "{\"location_id\":\"$LOC\",\"reason\":\" \",\"lines\":[{\"item_id\":\"$A\",\"qty\":1}],\"client_ref\":\"$(uuid)\"}"
# Stock reserved by an order cannot be counted away.
RES=$(mk "CR-$T")
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$RES\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$(uuid)\",\"revision\":1,\"source_key\":\"cnt-$T\",\"payload\":[{\"item_id\":\"$RES\",\"qty\":8,\"sales_order_line_id\":\"$(uuid)\",\"order_number\":\"CNT-$T\"}]}" >/dev/null
refused "a count below the reserved quantity is refused" sheet "[{\"item_id\":\"$RES\",\"qty\":2}]"
expect "the reserved item kept its stock" "$(onhand CR)" "10"
# Lot-tracked balances are counted per lot. No action creates a lot, so the test inserts one directly (needs FLUTICS_PSQL).
if [[ -n ${FLUTICS_PSQL:-} ]]; then
  SCHEMA=$($FLUTICS_PSQL -Atc "select schema_name from flutics.apps where slug='inventory'")
  LOT=$(mk "CL-$T")
  LID=$(uuid)
  $FLUTICS_PSQL -qc "insert into $SCHEMA.lots (id, item_id, lot_code) values ('$LID', '$LOT', 'L1-$T'), (gen_random_uuid(), '$LOT', 'L2-$T')" >/dev/null
  for code in L1 L2; do act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$LOT\",\"to_location_id\":\"$LOC\",\"lot_id\":\"$($FLUTICS_PSQL -Atc "select id from $SCHEMA.lots where lot_code='$code-$T'")\",\"qty\":5,\"client_ref\":\"$(uuid)\"}" >/dev/null; done
  lotrows() { qry inventory count_sheet_lines "{\"location_id\":\"$LOC\",\"q\":\"CL-$T\"}" | jq -r '"\(.lot_key)=\(.on_hand|tonumber)"' | tr '\n' ' '; }
  expect "the sheet lists one row per lot" "$(lotrows)" "L1-$T=5 L2-$T=5 "
  sheet "[{\"item_id\":\"$LOT\",\"lot_key\":\"L1-$T\",\"qty\":3},{\"item_id\":\"$LOT\",\"lot_key\":\"L2-$T\",\"qty\":0}]" >/dev/null
  expect "a lot is counted on its own balance and a zeroed lot leaves the sheet" "$(lotrows)" "L1-$T=3 "
  refused "an unknown lot refuses the sheet" sheet "[{\"item_id\":\"$LOT\",\"lot_key\":\"nope-$T\",\"qty\":1}]"
else
  echo "skip: lot counts need FLUTICS_PSQL"
fi
finish
