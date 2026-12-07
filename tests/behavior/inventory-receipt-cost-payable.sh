#!/usr/bin/env bash
# Behavior: receiving a purchase draft line sets the item cost (D4) and opens one payable per receipt.
# Run after publishing apps/billing and apps/inventory to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
SUPNAME="Forn Custo $T"; SUP=$(uuid); SKU="CST-$T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPNAME\"}" >/dev/null
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Custo $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null
ITEM=$(qry inventory stock_list | jq -r "select(.sku==\"$SKU\")|.id" | head -1)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM\",\"supplier_sku\":\"X$T\",\"price_minor\":1000,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
DRAFT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPNAME\")|.id" | head -1)
LINE=$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.id' | head -1)
cost() { qry inventory item_detail "{\"item_id\":\"$ITEM\"}" | jq -r ".std_cost_minor"; }
expect "no cost before the first receipt" "$(cost)" "null"
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":6,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory receive_draft_line "{\"line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":4,\"location_id\":\"$LOC\"}" >/dev/null
expect "receipt sets the item cost to the line price" "$(cost)" "1000"

KEY="bt-rcpt-$T"
BILL="{\"source_key\":\"$KEY\",\"supplier\":\"$SUPNAME\",\"document\":\"MC-$T\",\"due_date\":\"2026-12-30\",\"amount_minor\":4000}"
act billing bill_receipt_v1 "$BILL" >/dev/null
act billing bill_receipt_v1 "$BILL" >/dev/null
N=$(qry billing bills_list | jq -r "select(.supplier==\"$SUPNAME\")|.amount_minor" | wc -l)
expect "a repeated receipt key opens one bill" "$N" "1"
expect "the bill carries amount and due date" "$(qry billing bills_list | jq -r "select(.supplier==\"$SUPNAME\")|\"\(.amount_minor)/\(.due)/\(.status)\"")" "4000/2026-12-30/open"
if act billing bill_receipt_v1 "{\"source_key\":\"bt-z-$T\",\"supplier\":\"X\",\"due_date\":\"2026-12-30\",\"amount_minor\":0}" >/dev/null 2>&1; then expect "zero amount is refused" "accepted" "refused"; else expect "zero amount is refused" "refused" "refused"; fi
# A receipt movement that names another item's draft line must not move this item's cost.
SKU2="CST2-$T"; act inventory save_item "{\"sku\":\"$SKU2\",\"name\":\"Outro $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM2=$(qry inventory stock_list | jq -r "select(.sku==\"$SKU2\")|.id" | head -1)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM2\",\"to_location_id\":\"$LOC\",\"qty\":1,\"purchase_draft_line_id\":\"$LINE\",\"client_ref\":\"$(uuid)\"}" >/dev/null 2>&1 || true
expect "another item's line does not set this item's cost" "$(qry inventory item_detail "{\"item_id\":\"$ITEM2\"}" | jq -r .std_cost_minor)" "null"
finish
