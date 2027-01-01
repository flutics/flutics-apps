#!/usr/bin/env bash
# Behavior: save_lot, lot-tracked receipts/movements, and validation (gap 6 lots).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
mk() { act inventory save_item "{\"sku\":\"$1\",\"name\":\"Lotes $1\",\"kind\":\"component\",\"uom\":\"un\"}" >/dev/null; qry inventory stock_list "{\"q\":\"$1\"}" | jq -r .id | head -1; }
lot_id() { qry inventory lots_list "{\"item_id\":\"$1\"}" | jq -r "select(.lot_code==\"$2\")|.id" | head -1; }
balance() { qry inventory item_balances "{\"item_id\":\"$1\"}" | jq -r "select(.lot_key==\"$2\")|.on_hand|tonumber" | head -1; }

ITEM=$(mk "LT-$T")
CODE="L-$T"
act inventory save_lot "{\"item_id\":\"$ITEM\",\"lot_code\":\"$CODE\",\"expires_on\":\"2030-06-15\"}" >/dev/null
expect "save_lot creates one lot" "$(qry inventory lots_list "{\"item_id\":\"$ITEM\"}" | jq -s 'length')" "1"
LID=$(lot_id "$ITEM" "$CODE")
[[ -n $LID ]] || { echo "FAIL missing lot id"; exit 1; }
act inventory save_lot "{\"item_id\":\"$ITEM\",\"lot_code\":\"$CODE\",\"expires_on\":\"2031-01-01\"}" >/dev/null
expect "repeated save_lot is idempotent" "$(qry inventory lots_list "{\"item_id\":\"$ITEM\"}" | jq -s 'length')" "1"
expect "repeated save_lot updates expiry" "$(qry inventory lots_list "{\"item_id\":\"$ITEM\"}" | jq -r .expires_on)" "2031-01-01"

act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"lot_id\":\"$LID\",\"qty\":7,\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "receipt raises lot balance in item_balances" "$(balance "$ITEM" "$CODE")" "7"
expect "lots_list shows balance" "$(qry inventory lots_list "{\"item_id\":\"$ITEM\"}" | jq -r '.balance|tonumber')" "7"

OTHER=$(mk "LO-$T")
act inventory save_lot "{\"item_id\":\"$OTHER\",\"lot_code\":\"X-$T\",\"notes\":null}" >/dev/null
OID=$(lot_id "$OTHER" "X-$T")
refused "lot of another item is refused on movement" act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"lot_id\":\"$OID\",\"qty\":1,\"client_ref\":\"$(uuid)\"}"
refused "unknown lot_id is refused" act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"lot_id\":\"$(uuid)\",\"qty\":1,\"client_ref\":\"$(uuid)\"}"

# receive_draft_line with lot_id when a sent line exists
SUPN="Forn Lotes $T"; SUP=$(uuid)
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPN\"}" >/dev/null
RI=$(mk "LR-$T")
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$RI\",\"supplier_sku\":\"S$T\",\"price_minor\":500,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory save_item "{\"sku\":\"LR-$T\",\"name\":\"Lotes $T\",\"min_qty\":50,\"reorder_qty\":50}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
DRAFT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPN\")|.id" | head -1)
LINE=$(qry inventory draft_lines "{\"draft_id\":\"$DRAFT\"}" | jq -r '.id' | head -1)
act inventory save_lot "{\"item_id\":\"$RI\",\"lot_code\":\"PO-$T\",\"notes\":null}" >/dev/null
PLID=$(lot_id "$RI" "PO-$T")
prep_draft_receive "$DRAFT"
act inventory receive_draft_line "{\"line_id\":\"$LINE\",\"item_id\":\"$RI\",\"qty\":5,\"location_id\":\"$LOC\",\"lot_id\":\"$PLID\"}" >/dev/null
expect "receive_draft_line with lot_id posts balance" "$(balance "$RI" "PO-$T")" "5"

# count sheet still works per lot_key
act inventory post_count_sheet "{\"location_id\":\"$LOC\",\"reason\":\"Lotes $T\",\"lines\":[{\"item_id\":\"$ITEM\",\"lot_key\":\"$CODE\",\"qty\":6}],\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "count sheet with lot_key adjusts balance" "$(balance "$ITEM" "$CODE")" "6"

refused "a lot code with surrounding spaces is refused" act inventory save_lot "{\"item_id\":\"$ITEM\",\"lot_code\":\" SP-$T \",\"notes\":null}"
refused "a lot of an unknown item is refused" act inventory save_lot "{\"item_id\":\"$(uuid)\",\"lot_code\":\"NI-$T\",\"notes\":null}"
# Role guard (RLS): a user outside warehouse/ops-admin cannot create lots. Needs FLUTICS_OTHER_EMAIL, a user with inventory access but neither group.
if [[ -n ${FLUTICS_OTHER_EMAIL:-} ]]; then
  ADMIN_EMAIL=$FLUTICS_EMAIL; FLUTICS_EMAIL=$FLUTICS_OTHER_EMAIL; login
  expect "that user can read lots" "$(qry inventory lots_list "{\"item_id\":\"$ITEM\"}" | jq -s 'length')" "1"
  refused "a user without warehouse/ops-admin cannot save_lot" act inventory save_lot "{\"item_id\":\"$ITEM\",\"lot_code\":\"NO-$T\",\"notes\":null}"
  FLUTICS_EMAIL=$ADMIN_EMAIL; login
else
  echo "skip: set FLUTICS_OTHER_EMAIL for the save_lot role-guard check"
fi
finish