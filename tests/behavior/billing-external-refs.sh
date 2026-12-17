#!/usr/bin/env bash
# Behavior: external_ref upsert actions (importer contract v1).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ref() { echo "dolibarr:test:$T:$1"; }
ids() { qry billing external_refs "{\"external_ref\":\"$1\"}" | jq -r .id; }
count_refs() { ids "$1" | wc -l | tr -d ' '; }

CL=$(ref client)
r1=$(act billing upsert_client_v1 "{\"external_ref\":\"$CL\",\"legal_name\":\"Import $T\"}")
expect "client create row_count" "$(echo "$r1" | jq -r .row_count)" "1"
id1=$(echo "$r1" | jq -r '.id // empty')
[[ -n $id1 ]] || id1=$(ids "$CL")
r2=$(act billing upsert_client_v1 "{\"external_ref\":\"$CL\",\"legal_name\":\"Import $T renamed\"}")
expect "client reimport row_count" "$(echo "$r2" | jq -r .row_count)" "0"
expect "client no duplicate ref" "$(count_refs "$CL")" "1"
expect "client id found" "${#id1}" "36"
expect "client same id" "$(ids "$CL")" "$id1"

TAX="99.$(printf '%03d' $((T % 1000))).$(printf '%03d' $((T / 1000 % 1000)))/0001-$(printf '%02d' $((T % 97)))"
TID=$(uuid)
act billing save_client "{\"id\":\"$TID\",\"legal_name\":\"Tax link $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"$TAX\"}" >/dev/null
CLTAX=$(ref client-tax)
rlink=$(act billing upsert_client_v1 "{\"external_ref\":\"$CLTAX\",\"legal_name\":\"Tax link $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"$TAX\"}")
expect "client link by tax_id row_count" "$(echo "$rlink" | jq -r .row_count)" "0"
expect "client link keeps id" "$(ids "$CLTAX")" "$TID"
dup=$(act billing upsert_client_v1 "{\"external_ref\":\"$(ref client-tax2)\",\"legal_name\":\"Other $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"$TAX\"}" 2>&1)
expect "second ref on same tax_id is refused" "$([[ $dup == *external_ref* ]] && echo refused)" "refused"

INV=$(ref inv)
rinv1=$(act billing upsert_invoice_v1 "{\"external_ref\":\"$INV\",\"client_external_ref\":\"$CL\",\"total_minor\":100000,\"dolibarr_status\":1,\"installments\":[{\"seq\":1,\"due_date\":\"2099-06-01\",\"amount_minor\":60000},{\"seq\":2,\"due_date\":\"2099-07-01\",\"amount_minor\":40000}]}")
expect "invoice create row_count" "$(echo "$rinv1" | jq -r .row_count)" "1"
inv_id=$(ids "$INV")
rinv2=$(act billing upsert_invoice_v1 "{\"external_ref\":\"$INV\",\"client_external_ref\":\"$CL\",\"total_minor\":100000,\"dolibarr_status\":1,\"installments\":[{\"seq\":1,\"due_date\":\"2099-06-01\",\"amount_minor\":60000},{\"seq\":2,\"due_date\":\"2099-07-01\",\"amount_minor\":40000}]}")
expect "invoice reimport row_count" "$(echo "$rinv2" | jq -r .row_count)" "0"
expect "invoice same id" "$(ids "$INV")" "$inv_id"

INV2=$(ref inv2)
act billing upsert_invoice_v1 "{\"external_ref\":\"$INV2\",\"client_external_ref\":\"$CL\",\"total_minor\":50000,\"dolibarr_status\":1,\"installments\":[{\"seq\":1,\"due_date\":\"2099-08-01\",\"amount_minor\":50000}]}" >/dev/null
PAY1=$(ref pay1)
PAY2=$(ref pay2)
act billing upsert_payment_v1 "{\"external_ref\":\"$PAY1\",\"invoice_external_ref\":\"$INV\",\"amount_minor\":60000,\"method\":\"transfer\",\"paid_at\":\"2020-03-01T12:00:00Z\"}" >/dev/null
act billing upsert_payment_v1 "{\"external_ref\":\"$PAY2\",\"invoice_external_ref\":\"$INV2\",\"amount_minor\":50000,\"method\":\"transfer\",\"paid_at\":\"2020-03-02T12:00:00Z\"}" >/dev/null
rp1=$(act billing upsert_payment_v1 "{\"external_ref\":\"$PAY1\",\"invoice_external_ref\":\"$INV\",\"amount_minor\":60000,\"method\":\"transfer\",\"paid_at\":\"2020-03-01T12:00:00Z\"}")
expect "payment reimport row_count" "$(echo "$rp1" | jq -r .row_count)" "0"
st_inv() {
  local id; id=$(ids "$1")
  qry billing invoice_detail "{\"invoice_id\":\"$id\"}" | jq -r .status
}
expect "partial invoice" "$(st_inv "$INV")" "partial"

INVW=$(ref inv-writeoff)
act billing upsert_invoice_v1 "{\"external_ref\":\"$INVW\",\"client_external_ref\":\"$CL\",\"total_minor\":80000,\"dolibarr_status\":2,\"close_code\":\"BANK\",\"installments\":[{\"seq\":1,\"due_date\":\"2020-01-01\",\"amount_minor\":50000},{\"seq\":2,\"due_date\":\"2020-02-01\",\"amount_minor\":30000}]}" >/dev/null
open_i() { qry billing installments_list "{\"invoice_id\":\"$(ids "$INVW")\"}" | jq -r 'select(.status=="open" or .status=="overdue")|.id' | wc -l | tr -d ' '; }
expect "write-off closed paid status" "$(st_inv "$INVW")" "paid"
expect "write-off no open installments" "$(open_i)" "0"
PW=$(ref pay-writeoff)
act billing upsert_payment_v1 "{\"external_ref\":\"$PW\",\"invoice_external_ref\":\"$INVW\",\"amount_minor\":50000,\"method\":\"transfer\",\"paid_at\":\"2020-01-15T12:00:00Z\"}" >/dev/null
expect "write-off stays paid after payment import" "$(st_inv "$INVW")" "paid"
expect "write-off still no open installments" "$(open_i)" "0"
wid=$(ids "$INVW")
o=$(act billing record_payment "{\"invoice_id\":\"$wid\",\"amount_minor\":30000}" 2>&1)
expect "write-off refuses manual payment" "$([[ $o == *PAYMENT_FAILED* || $o == *pagamento* ]] && echo refused)" "refused"
o=$(act billing issue_credit_note "{\"invoice_id\":\"$wid\",\"amount_minor\":30000,\"reason\":\"x\"}" 2>&1)
expect "write-off refuses credit note" "$([[ $o == *CREDIT_FAILED* || $o == *crédito* ]] && echo refused)" "refused"
act billing upsert_invoice_v1 "{\"external_ref\":\"$INVW\",\"client_external_ref\":\"$CL\",\"total_minor\":80000,\"dolibarr_status\":2,\"close_code\":\"BANK\"}" >/dev/null
expect "write-off note not duplicated" "$(qry billing invoice_detail "{\"invoice_id\":\"$wid\"}" | jq -r '.notes' | grep -c close_code)" "1"

INVAB=$(ref inv-abandon)
act billing upsert_invoice_v1 "{\"external_ref\":\"$INVAB\",\"client_external_ref\":\"$CL\",\"total_minor\":10000,\"dolibarr_status\":3}" >/dev/null
expect "abandoned void" "$(st_inv "$INVAB")" "void"

# Historical money is not capped at the open balance, and a closed invoice abandoned later stays void.
act billing upsert_payment_v1 "{\"external_ref\":\"$(ref pay-over)\",\"invoice_external_ref\":\"$INV2\",\"amount_minor\":1}" >/dev/null
expect "overpaid invoice stays paid" "$(st_inv "$INV2")" "paid"
act billing upsert_invoice_v1 "{\"external_ref\":\"$INVW\",\"client_external_ref\":\"$CL\",\"total_minor\":80000,\"dolibarr_status\":3}" >/dev/null
act billing upsert_payment_v1 "{\"external_ref\":\"$PW\",\"invoice_external_ref\":\"$INVW\",\"amount_minor\":50000}" >/dev/null
expect "closed then abandoned is void" "$(st_inv "$INVW")" "void"
expect "closed then abandoned has no open installments" "$(open_i)" "0"
act billing upsert_invoice_v1 "{\"external_ref\":\"$INVW\",\"client_external_ref\":\"$CL\",\"total_minor\":80000,\"dolibarr_status\":1}" >/dev/null
expect "reopened invoice is partial again" "$(st_inv "$INVW")" "partial"

finish