#!/usr/bin/env bash
# Behavior: quote/order import upserts are idempotent; lines and refs stay stable; guards reject bad payloads.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
ref_row() { qry sales external_ref_lookup "{\"external_ref\":\"$1\"}"; }
ref_id() { ref_row "$1" | jq -r .id | head -1; }
ref_kind() { ref_row "$1" | jq -r .kind | head -1; }

AREF="acct-doc-$T"
act sales upsert_account_v1 "{\"id\":\"$(uuid)\",\"external_ref\":\"$AREF\",\"legal_name\":\"Doc Import $T Ltda\"}" >/dev/null
AID=$(ref_id "$AREF")

SKU="DOC-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item doc $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
PREF="prod-doc-$T"
act sales upsert_product_v1 "{\"external_ref\":\"$PREF\",\"sku\":\"$SKU\",\"name\":\"Produto doc $T\",\"list_price_minor\":\"2500\"}" >/dev/null

LINES='[{"sku":"'"$SKU"'","qty":"2","unit_price_minor":"1000"}]'
QREF="qt-$T"
QID=$(uuid)
act sales upsert_quote_v1 "{\"id\":\"$QID\",\"external_ref\":\"$QREF\",\"account_external_ref\":\"$AREF\",\"status\":\"sent\",\"lines\":$LINES}" >/dev/null
expect "quote export kind" "$(ref_kind "$QREF")" "quote"
expect "quote export id" "$(ref_id "$QREF")" "$QID"
LINES_N=$(qry sales quote_lines_list "{\"quote_id\":\"$QID\"}" | jq -s 'length')
TOTAL1=$(qry sales quote_lines_list "{\"quote_id\":\"$QID\"}" | jq -s 'map(.line_total_minor|tonumber)|add')
act sales upsert_quote_v1 "{\"external_ref\":\"$QREF\",\"account_external_ref\":\"$AREF\",\"status\":\"sent\",\"lines\":$LINES}" >/dev/null
expect "quote idempotent one export row" "$(ref_row "$QREF" | jq -s length)" "1"
expect "quote line count stable" "$(qry sales quote_lines_list "{\"quote_id\":\"$QID\"}" | jq -s 'length')" "$LINES_N"
expect "quote id stable on retry" "$(ref_id "$QREF")" "$QID"
TOTAL2=$(qry sales quote_lines_list "{\"quote_id\":\"$QID\"}" | jq -s 'map(.line_total_minor|tonumber)|add')
expect "quote totals stable" "$TOTAL2" "$TOTAL1"

expect "quote bad qty rejected" "$(fails sales upsert_quote_v1 "{\"external_ref\":\"bad-qt-$T\",\"account_external_ref\":\"$AREF\",\"lines\":[{\"sku\":\"$SKU\",\"qty\":\"-1\"}]}")" "rejected"
expect "quote NaN qty rejected" "$(fails sales upsert_quote_v1 "{\"external_ref\":\"bad-qt2-$T\",\"account_external_ref\":\"$AREF\",\"lines\":[{\"sku\":\"$SKU\",\"qty\":\"1e3\"}]}")" "rejected"
expect "quote unknown account rejected" "$(fails sales upsert_quote_v1 "{\"external_ref\":\"bad-qt3-$T\",\"account_external_ref\":\"no-such-$T\",\"lines\":$LINES}")" "rejected"
expect "quote unknown product rejected" "$(fails sales upsert_quote_v1 "{\"external_ref\":\"bad-qt4-$T\",\"account_external_ref\":\"$AREF\",\"lines\":[{\"sku\":\"NOPE-$T\",\"qty\":\"1\"}]}")" "rejected"

OREF="ord-$T"
OID=$(uuid)
act sales upsert_order_v1 "{\"id\":\"$OID\",\"external_ref\":\"$OREF\",\"account_external_ref\":\"$AREF\",\"quote_external_ref\":\"$QREF\",\"status\":\"draft\",\"lines\":$LINES}" >/dev/null
expect "order export kind" "$(ref_kind "$OREF")" "order"
expect "order export id" "$(ref_id "$OREF")" "$OID"
OLINES1=$(qry sales order_lines "{\"order_id\":\"$OID\"}" | jq -s 'length')
act sales upsert_order_v1 "{\"external_ref\":\"$OREF\",\"account_external_ref\":\"$AREF\",\"status\":\"draft\",\"lines\":$LINES}" >/dev/null
expect "order line count stable on draft retry" "$(qry sales order_lines "{\"order_id\":\"$OID\"}" | jq -s 'length')" "$OLINES1"

act sales upsert_order_v1 "{\"external_ref\":\"$OREF\",\"account_external_ref\":\"$AREF\",\"status\":\"confirmed\",\"lines\":$LINES}" >/dev/null
STAT=$(qry sales order_detail "{\"order_id\":\"$OID\"}" | jq -r .status)
expect "order advanced to confirmed" "$STAT" "confirmed"
NEWLINES='[{"sku":"'"$SKU"'","qty":"3","unit_price_minor":"1000"}]'
act sales upsert_order_v1 "{\"external_ref\":\"$OREF\",\"account_external_ref\":\"$AREF\",\"status\":\"draft\",\"lines\":$NEWLINES}" >/dev/null
expect "order status not backwards" "$(qry sales order_detail "{\"order_id\":\"$OID\"}" | jq -r .status)" "confirmed"
expect "order lines frozen after confirm" "$(qry sales order_lines "{\"order_id\":\"$OID\"}" | jq -s 'length')" "$OLINES1"

expect "order unknown quote rejected" "$(fails sales upsert_order_v1 "{\"external_ref\":\"bad-ord-$T\",\"account_external_ref\":\"$AREF\",\"quote_external_ref\":\"no-quote-$T\",\"lines\":$LINES}")" "rejected"
expect "order bad money rejected" "$(fails sales upsert_order_v1 "{\"external_ref\":\"bad-ord2-$T\",\"account_external_ref\":\"$AREF\",\"lines\":[{\"sku\":\"$SKU\",\"qty\":\"1\",\"unit_price_minor\":\"12.5\"}]}")" "rejected"

expect "order bad date rejected" "$(fails sales upsert_order_v1 "{\"external_ref\":\"bad-ord3-$T\",\"account_external_ref\":\"$AREF\",\"promised_date\":\"2026-13-45\",\"lines\":$LINES}")" "rejected"
expect "order overflow money rejected" "$(fails sales upsert_order_v1 "{\"external_ref\":\"bad-ord4-$T\",\"account_external_ref\":\"$AREF\",\"lines\":[{\"sku\":\"$SKU\",\"qty\":\"1\",\"unit_price_minor\":\"99999999999999999999\"}]}")" "rejected"
expect "order bad id rejected" "$(fails sales upsert_order_v1 "{\"id\":\"abc\",\"external_ref\":\"bad-ord5-$T\",\"account_external_ref\":\"$AREF\",\"lines\":$LINES}")" "rejected"

# Draft order: discount change retotals; cancelled never reopens.
DREF="ord-disc-$T"
act sales upsert_order_v1 "{\"external_ref\":\"$DREF\",\"account_external_ref\":\"$AREF\",\"lines\":$LINES}" >/dev/null
act sales upsert_order_v1 "{\"external_ref\":\"$DREF\",\"account_external_ref\":\"$AREF\",\"discount_minor\":\"100\",\"lines\":$LINES}" >/dev/null
DID=$(ref_id "$DREF")
expect "order discount retotals" "$(qry sales order_detail "{\"order_id\":\"$DID\"}" | jq -r '.subtotal_minor - .total_minor')" "100"
act sales upsert_order_v1 "{\"external_ref\":\"$DREF\",\"account_external_ref\":\"$AREF\",\"status\":\"cancelled\",\"lines\":$LINES}" >/dev/null
act sales upsert_order_v1 "{\"external_ref\":\"$DREF\",\"account_external_ref\":\"$AREF\",\"status\":\"confirmed\",\"lines\":$LINES}" >/dev/null
expect "cancelled order stays cancelled" "$(qry sales order_detail "{\"order_id\":\"$DID\"}" | jq -r .status)" "cancelled"

finish
