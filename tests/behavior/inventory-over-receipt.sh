#!/usr/bin/env bash
# Behavior: a receipt may pass the ordered quantity only within the tolerance (gap E11).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
OLD=$(qry inventory get_settings | jq -r .receipt_tolerance_pct)
trap 'act inventory save_settings "{\"receipt_tolerance_pct\":$OLD}" >/dev/null' EXIT
SUP=$(uuid); SUPN="Forn Rec $T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPN\"}" >/dev/null
act inventory save_item "{\"sku\":\"OR-$T\",\"name\":\"Recebe $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"OR-$T\"}" | jq -r .id | head -1)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM\",\"supplier_sku\":\"X$T\",\"price_minor\":1000,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory save_item "{\"sku\":\"OR-$T\",\"name\":\"Recebe $T\",\"min_qty\":100,\"reorder_qty\":100}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
DRAFT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPN\")|.id" | head -1)
LINE=$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.id' | head -1)
ORD=$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.qty' | head -1 | cut -d. -f1)
expect "the draft orders 100" "$ORD" "100"
recv() { act inventory receive_draft_line "{\"line_id\":\"$LINE\",\"item_id\":\"$ITEM\",\"qty\":$1,\"location_id\":\"$LOC\"}"; }
got() { qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.received_qty' | head -1 | cut -d. -f1; }
act inventory save_settings '{"receipt_tolerance_pct":5}' >/dev/null
expect "tolerance is stored" "$(qry inventory get_settings | jq -r .receipt_tolerance_pct)" "5"
refused "receiving 6% over the order is refused" recv 106
expect "nothing was received by the refused call" "$(got)" "0"
recv 105 >/dev/null
expect "exactly the tolerance is accepted" "$(got)" "105"
refused "any further excess is refused" recv 1
act inventory save_settings '{"receipt_tolerance_pct":10}' >/dev/null
recv 5 >/dev/null
expect "a higher tolerance accepts more" "$(got)" "110"
refused "still not beyond the new tolerance" recv 1
refused "an invalid tolerance is refused" act inventory save_settings '{"receipt_tolerance_pct":150}'
finish
