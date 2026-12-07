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
finish
