#!/usr/bin/env bash
# Behavior: saving an item's minimum opens or resolves its stock alert right away (gap E10).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
SKU="MA-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Minimo $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .id | head -1)
alert() { qry inventory alerts_list | jq -r "select(.sku==\"$SKU\" and .status!=\"resolved\")|\"\(.severity)/\(.status)\"" | head -1; }
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "no minimum, no alert" "$(alert)" ""
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Minimo $T\",\"min_qty\":20,\"reorder_qty\":50}" >/dev/null
expect "raising the minimum above stock opens an alert" "$(alert)" "low_stock/open"
expect "stock list shows the lot size" "$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r '"\(.min_qty)/\(.reorder_qty)"')" "20/50"
expect "saving the item drafts no purchase" "$(qry inventory alerts_list | jq -r "select(.sku==\"$SKU\" and .status!=\"resolved\")|.draft_number" | head -1)" "null"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Minimo $T\",\"min_qty\":5}" >/dev/null
expect "lowering the minimum below stock resolves the alert" "$(alert)" ""
NEW="MB-$T"
act inventory save_item "{\"sku\":\"$NEW\",\"name\":\"Novo $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":8,\"reorder_qty\":16}" >/dev/null
expect "a new item with a minimum and no stock opens an alert" "$(qry inventory alerts_list | jq -r "select(.sku==\"$NEW\" and .status!=\"resolved\")|.severity" | head -1)" "stockout"
finish
