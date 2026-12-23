#!/usr/bin/env bash
# Behavior: stock balance import is idempotent; rejects bad qty, unknown sku/location, and qty changes.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }

SKU="SB-$T"
LC="SB$T"
act inventory save_location "{\"code\":\"$LC\",\"name\":\"Saldo $T\",\"kind\":\"warehouse\",\"reservable\":true,\"sort\":9}" >/dev/null
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Saldo imp $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .id)
ON0=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .on_hand)

REF="sb-ref-$T"
act inventory import_stock_balance_v1 "{\"external_ref\":\"$REF\",\"sku\":\"$SKU\",\"qty\":\"5.5\",\"location_code\":\"$LC\",\"unit_cost_minor\":\"1200\"}" >/dev/null
ON1=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .on_hand)
act inventory import_stock_balance_v1 "{\"external_ref\":\"$REF\",\"sku\":\"$SKU\",\"qty\":\"5.5\",\"location_code\":\"$LC\"}" >/dev/null
ON2=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .on_hand)
DELTA=$(jq -n --arg a "$ON2" --arg b "$ON0" '($a|tonumber) - ($b|tonumber)')
expect "stock increased by import qty" "$DELTA" "5.5"
expect "idempotent retry same on_hand" "$ON2" "$ON1"

expect "bad qty rejected" "$(fails inventory import_stock_balance_v1 "{\"external_ref\":\"bad-$T\",\"sku\":\"$SKU\",\"qty\":\"0\"}")" "rejected"
expect "NaN qty rejected" "$(fails inventory import_stock_balance_v1 "{\"external_ref\":\"bad2-$T\",\"sku\":\"$SKU\",\"qty\":\"nan\"}")" "rejected"
expect "unknown sku rejected" "$(fails inventory import_stock_balance_v1 "{\"external_ref\":\"bad3-$T\",\"sku\":\"NOPE-$T\",\"qty\":\"1\"}")" "rejected"
expect "unknown location rejected" "$(fails inventory import_stock_balance_v1 "{\"external_ref\":\"bad4-$T\",\"sku\":\"$SKU\",\"qty\":\"1\",\"location_code\":\"ZZ-NOPE-$T\"}")" "rejected"
expect "changed qty re-import rejected" "$(fails inventory import_stock_balance_v1 "{\"external_ref\":\"$REF\",\"sku\":\"$SKU\",\"qty\":\"6\",\"location_code\":\"$LC\"}")" "rejected"

finish