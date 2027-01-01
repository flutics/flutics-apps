#!/usr/bin/env bash
# Behavior: reversing a receipt cancels its open payable; a payable already paid stays and is flagged (Billing pulls receipts, Inventory cannot see Billing).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
SUP=$(uuid); SUPN="Forn Estorno $T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPN\"}" >/dev/null
act inventory save_item "{\"sku\":\"RP-$T\",\"name\":\"Estorno pagar $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"RP-$T\"}" | jq -r .id | head -1)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM\",\"supplier_sku\":\"X$T\",\"price_minor\":1000,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory save_item "{\"sku\":\"RP-$T\",\"name\":\"Estorno pagar $T\",\"min_qty\":20,\"reorder_qty\":20}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
DRAFT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPN\")|.id" | head -1)
LINE=$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.id' | head -1)
prep_draft_receive "$DRAFT"
for q in 4 3; do act inventory receive_draft_line "{\"line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":$q,\"location_id\":\"$LOC\"}" >/dev/null; done
act billing bill_receipts "{}" >/dev/null
bill() { qry billing bills_list | jq -r "select(.supplier==\"$SUPN\" and .amount_minor==$1)|.$2"; }
mv() { qry inventory reversible_movements | jq -r "select(.sku==\"RP-$T\" and .kind==\"receipt\" and .reversed==false and (.qty|tonumber)==$1)|.id" | head -1; }
expect "each receipt opened its bill" "$(bill 4000 status)/$(bill 3000 status)" "open/open"
act inventory reverse_movement "{\"movement_id\":\"$(mv 4)\",\"reason\":\"Nota errada\"}" >/dev/null
act billing bill_receipts "{}" >/dev/null
expect "the reversed receipt's open bill is cancelled" "$(bill 4000 status)" ""
expect "the other bill is untouched" "$(bill 3000 status)" "open"
act billing bill_receipts "{}" >/dev/null
expect "a repeated pull does not reopen the cancelled bill" "$(bill 4000 status)" ""
# A paid bill cannot be undone: it stays paid and is flagged.
act billing pay_bill "{\"id\":\"$(bill 3000 id)\"}" >/dev/null
expect "a paid bill is not flagged before the reversal" "$(bill 3000 receipt_reversed)" "false"
act inventory reverse_movement "{\"movement_id\":\"$(mv 3)\",\"reason\":\"Devolução\"}" >/dev/null
act billing bill_receipts "{}" >/dev/null
expect "a paid bill stays paid" "$(bill 3000 status)" "paid"
expect "a paid bill of a reversed receipt is flagged" "$(bill 3000 receipt_reversed)" "true"
finish
