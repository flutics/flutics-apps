#!/usr/bin/env bash
# Behavior: receipts, issues and transfers can each be reversed once (gap E12).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
LOC2=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 2p)
SUP=$(uuid); SUPN="Forn Est $T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPN\"}" >/dev/null
act inventory save_item "{\"sku\":\"RV-$T\",\"name\":\"Estorno $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"RV-$T\"}" | jq -r .id | head -1)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM\",\"supplier_sku\":\"X$T\",\"price_minor\":1000,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory save_item "{\"sku\":\"RV-$T\",\"name\":\"Estorno $T\",\"min_qty\":10,\"reorder_qty\":10}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
DRAFT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPN\")|.id" | head -1)
LINE=$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.id' | head -1)
prep_draft_receive "$DRAFT"
on_hand() { qry inventory item_balances "{\"item_id\":\"$ITEM\"}" | jq -r "select(.location_id==\"$1\")|.on_hand" | head -1 | cut -d. -f1; }
mvid() { qry inventory reversible_movements | jq -r "select(.sku==\"RV-$T\" and .kind==\"$1\" and .reversed==false)|.id" | head -1; }
status() { qry inventory drafts_list | jq -r "select(.id==\"$DRAFT\")|.status"; }

act inventory receive_draft_line "{\"line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":10,\"location_id\":\"$LOC\"}" >/dev/null
expect "receipt adds stock" "$(on_hand $LOC)" "10"
expect "draft is received" "$(status)" "received"
REC=$(mvid receipt)
act inventory reverse_movement "{\"movement_id\":\"$REC\",\"reason\":\"Nota errada\"}" >/dev/null
expect "reversing the receipt takes the stock back" "$(on_hand $LOC)" "0"
expect "the line is open to receive again" "$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.received_qty' | head -1 | cut -d. -f1)" "0"
expect "the draft is no longer received" "$([ "$(status)" != received ] && echo yes)" "yes"
refused "a receipt cannot be reversed twice" act inventory reverse_movement "{\"movement_id\":\"$REC\"}"
expect "the receipt is marked reversed" "$(qry inventory reversible_movements | jq -r "select(.id==\"$REC\")|.reversed")" "true"

act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":20,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory post_movement "{\"kind\":\"issue\",\"item_id\":\"$ITEM\",\"from_location_id\":\"$LOC\",\"qty\":5,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory reverse_movement "{\"movement_id\":\"$(mvid issue)\"}" >/dev/null
expect "reversing an issue gives the stock back" "$(on_hand $LOC)" "20"
act inventory post_movement "{\"kind\":\"transfer\",\"item_id\":\"$ITEM\",\"from_location_id\":\"$LOC\",\"to_location_id\":\"$LOC2\",\"qty\":8,\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "transfer moved 8" "$(on_hand $LOC2)" "8"
act inventory reverse_movement "{\"movement_id\":\"$(mvid transfer)\"}" >/dev/null
expect "reversing the transfer moves it back" "$(on_hand $LOC)/$(on_hand $LOC2)" "20/0"
act inventory post_movement "{\"kind\":\"issue\",\"item_id\":\"$ITEM\",\"from_location_id\":\"$LOC\",\"qty\":15,\"client_ref\":\"$(uuid)\"}" >/dev/null
refused "a receipt cannot be reversed once its stock is gone" act inventory reverse_movement "{\"movement_id\":\"$(mvid receipt)\"}"
act inventory post_movement "{\"kind\":\"adjustment\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":9,\"reason\":\"Contagem\",\"client_ref\":\"$(uuid)\"}" >/dev/null
ADJ=$(qry inventory movements_recent '{"limit":5}' | jq -r 'select(.kind=="adjustment")|.id' | head -1)
refused "an adjustment cannot be reversed" act inventory reverse_movement "{\"movement_id\":\"$ADJ\"}"
finish
