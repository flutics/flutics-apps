#!/usr/bin/env bash
# Behavior: inline edits send one field to save_supplier_item; the others keep their value and bad values are refused.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
SID=$(uuid)
act inventory save_supplier "{\"id\":\"$SID\",\"name\":\"Inline $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"IL-$T\",\"name\":\"Inline $T\",\"kind\":\"component\",\"uom\":\"un\"}" >/dev/null
IID=$(qry inventory stock_list "{\"q\":\"IL-$T\"}" | jq -r .id | head -1)
row() { qry inventory supplier_items_list "{\"supplier_id\":\"$SID\"}" | jq -r "select(.item_id==\"$IID\")|\"\(.price_minor)/\(.moq)/\(.pack_qty)/\(.price_valid_until)/\(.lead_time_days)\""; }
act inventory save_supplier_item "{\"supplier_id\":\"$SID\",\"item_id\":\"$IID\",\"price_minor\":1000,\"moq\":5}" >/dev/null
expect "mapping created" "$(row)" "1000/5/1/null/null"
act inventory save_supplier_item "{\"supplier_id\":\"$SID\",\"item_id\":\"$IID\",\"price_minor\":1250}" >/dev/null
expect "editing the price keeps lot and pack" "$(row)" "1250/5/1/null/null"
act inventory save_supplier_item "{\"supplier_id\":\"$SID\",\"item_id\":\"$IID\",\"price_valid_until\":\"2027-01-31\",\"lead_time_days\":7}" >/dev/null
expect "validity and lead time save alone" "$(row)" "1250/5/1/2027-01-31/7"
act inventory save_supplier_item "{\"supplier_id\":\"$SID\",\"item_id\":\"$IID\",\"price_minor\":-5}" >/dev/null 2>&1
expect "a negative price is refused" "$(row)" "1250/5/1/2027-01-31/7"
act inventory save_supplier_item "{\"supplier_id\":\"$SID\",\"item_id\":\"$IID\",\"moq\":0}" >/dev/null 2>&1
expect "a zero lot is refused" "$(row)" "1250/5/1/2027-01-31/7"
finish
