#!/usr/bin/env bash
# Behavior: a draft stocktake session snapshots the stock, takes counts, and on finalize adjusts only the differing lines, once.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
mk() { act inventory save_item "{\"sku\":\"$1\",\"name\":\"Inventario $1\",\"kind\":\"component\",\"uom\":\"un\",\"category\":\"INV-$T\"}" >/dev/null; qry inventory stock_list "{\"q\":\"$1\"}" | jq -r .id | head -1; }
A=$(mk "SA-$T"); B=$(mk "SB-$T"); C=$(mk "SC-$T")
for pair in "$A:10" "$B:4" "$C:6"; do
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"${pair%%:*}\",\"to_location_id\":\"$LOC\",\"qty\":${pair##*:},\"client_ref\":\"$(uuid)\"}" >/dev/null
done
onhand() { qry inventory count_sheet_lines "{\"location_id\":\"$LOC\",\"q\":\"$1-$T\"}" | jq -r '.on_hand | tonumber'; }
sid() { qry inventory count_sessions_list | jq -r "select(.reference==\"$1\")|.id" | head -1; }
status() { qry inventory count_sessions_list | jq -r "select(.reference==\"$1\")|.status"; }
line() { qry inventory count_session_lines_list "{\"session_id\":\"$1\",\"q\":\"$2-$T\"}" | jq -r .id | head -1; }
mksession() { act inventory create_count_session "{\"reference\":\"$1\",\"location_id\":\"$LOC\",\"category\":\"INV-$T\",\"client_ref\":\"$(uuid)\"}" >/dev/null; sid "$1"; }

REF="Contagem $T"; S=$(mksession "$REF")
expect "a new session is a draft" "$(status "$REF")" "draft"
expect "the snapshot lists the stock as expected" "$(qry inventory count_session_lines_list "{\"session_id\":\"$S\"}" | jq -r '"\(.sku)=\(.expected|tonumber)"' | sort | tr '\n' ' ')" "SA-$T=10 SB-$T=4 SC-$T=6 "
LA=$(line "$S" SA); LB=$(line "$S" SB); LC=$(line "$S" SC)
refused "a negative count is refused" act inventory set_count_line "{\"line_id\":\"$LA\",\"counted\":-1}"
act inventory set_count_line "{\"line_id\":\"$LA\",\"counted\":7}" >/dev/null
act inventory set_count_line "{\"line_id\":\"$LB\",\"counted\":0}" >/dev/null
act inventory set_count_line "{\"line_id\":\"$LC\",\"counted\":6}" >/dev/null
act inventory set_count_line "{\"line_id\":\"$LC\",\"counted\":9}" >/dev/null
act inventory clear_count_line "{\"line_id\":\"$LC\"}" >/dev/null
expect "a cleared line is not counted" "$(qry inventory count_session_lines_list "{\"session_id\":\"$S\",\"q\":\"SC-$T\"}" | jq -r '.counted')" "null"
act inventory set_count_line "{\"line_id\":\"$LC\",\"counted\":6}" >/dev/null
expect "counting does not touch stock" "$(onhand SA)" "10"
expect "the only-differences filter lists the divergent lines" "$(qry inventory count_session_lines_list "{\"session_id\":\"$S\",\"only_diff\":true}" | jq -r .sku | sort | tr '\n' ' ')" "SA-$T SB-$T "
# Stock moves after the snapshot: finalize applies the counted difference to the live stock.
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$A\",\"to_location_id\":\"$LOC\",\"qty\":5,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory finalize_count_session "{\"session_id\":\"$S\"}" >/dev/null
expect "a counted shortage is taken from the live stock" "$(onhand SA)" "12"
expect "a counted zero clears the balance" "$(onhand SB)" "0"
expect "an unchanged line stays" "$(onhand SC)" "6"
expect "only differing lines post movements" "$(qry inventory movements_recent '{"limit":200}' | jq -r "select(.reason==\"Contagem $REF\")|.sku" | sort | tr '\n' ' ')" "SA-$T SB-$T "
expect "the session is finalized" "$(status "$REF")" "finalized"
refused "a session finalizes once" act inventory finalize_count_session "{\"session_id\":\"$S\"}"
refused "a finalized session cannot be cancelled" act inventory cancel_count_session "{\"session_id\":\"$S\"}"
refused "a finalized session takes no more counts" act inventory set_count_line "{\"line_id\":\"$LA\",\"counted\":1}"
expect "the second finalize changed nothing" "$(onhand SA)" "12"

REF2="Cancelada $T"; S2=$(mksession "$REF2")
act inventory set_count_line "{\"line_id\":\"$(line "$S2" SC)\",\"counted\":1}" >/dev/null
act inventory cancel_count_session "{\"session_id\":\"$S2\"}" >/dev/null
expect "a cancelled session is cancelled" "$(status "$REF2")" "cancelled"
expect "cancelling leaves the stock alone" "$(onhand SC)" "6"
refused "a cancelled session cannot be finalized" act inventory finalize_count_session "{\"session_id\":\"$S2\"}"

REF3="Vazia $T"; S3=$(mksession "$REF3")
refused "finalizing with no counted line is refused" act inventory finalize_count_session "{\"session_id\":\"$S3\"}"
expect "the refused session stays a draft" "$(status "$REF3")" "draft"

REF4="Zerado $T"; S4=$(mksession "$REF4")
expect "an item counted down to zero is listed again" "$(qry inventory count_session_lines_list "{\"session_id\":\"$S4\",\"q\":\"SB-$T\"}" | jq -r '.expected|tonumber')" "0"
finish
