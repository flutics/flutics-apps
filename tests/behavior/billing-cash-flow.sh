#!/usr/bin/env bash
# Behavior: the cash flow query puts open bills and installments in their due month and paid ones in the month paid (gap 10). Uses deltas so existing data does not matter.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
export TZ=America/Sao_Paulo # Billing books months in this zone
THIS=$(date +%Y-%m-01)
M2=$(date -d "$THIS +2 month" +%F); M3=$(date -d "$THIS +3 month" +%F)
cell() { qry billing cash_flow | jq -r "select(.month==\"$1\")|.$2"; }
BO=$(cell "$M2" out_expected); BIE=$(cell "$M3" in_expected); BIA=$(cell "$THIS" in_actual); BOA=$(cell "$THIS" out_actual); BOE=$(cell "$THIS" out_expected)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }

B1=$(uuid)
act billing save_bill "{\"id\":\"$B1\",\"supplier\":\"Fluxo $T\",\"due_date\":\"$(date -d "$M2 +9 days" +%F)\",\"amount_minor\":3300}" >/dev/null
expect "an open bill is expected in its due month" "$(( $(cell "$M2" out_expected) - BO ))" "3300"
B2=$(uuid)
act billing save_bill "{\"id\":\"$B2\",\"supplier\":\"Fluxo $T\",\"due_date\":\"2020-01-10\",\"amount_minor\":1100}" >/dev/null
expect "an overdue bill is expected in the current month" "$(( $(cell "$THIS" out_expected) - BOE ))" "1100"
act billing pay_bill "{\"id\":\"$B2\",\"paid_on\":\"$(date +%F)\"}" >/dev/null
expect "paying moves it from expected to paid" "$(( $(cell "$THIS" out_expected) - BOE )),$(( $(cell "$THIS" out_actual) - BOA ))" "0,1100"
B3=$(uuid)
act billing save_bill "{\"id\":\"$B3\",\"supplier\":\"Fluxo $T\",\"due_date\":\"$(date -d "$M2 +10 days" +%F)\",\"amount_minor\":500}" >/dev/null
act billing void_bill "{\"id\":\"$B3\"}" >/dev/null
expect "a cancelled bill is not expected" "$(( $(cell "$M2" out_expected) - BO ))" "3300"

CL=$(uuid); act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Fluxo $T\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"CF-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":100000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"$(date -d "$M3 +4 days" +%F)\",\"amount_minor\":100000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"CF-$T\"}" | jq -r .id | head -1)
expect "an open installment is expected in its due month" "$(( $(cell "$M3" in_expected) - BIE ))" "100000"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":40000}" >/dev/null
expect "a payment counts as received now" "$(( $(cell "$THIS" in_actual) - BIA ))" "40000"
expect "the installment expects only what is left" "$(( $(cell "$M3" in_expected) - BIE ))" "60000"
PAY=$(qry billing payments_list | jq -r "select(.invoice_id==\"$INV\")|.id" | head -1)
act billing reverse_payment "{\"payment_id\":\"$PAY\"}" >/dev/null
expect "a reversed payment is no longer received" "$(( $(cell "$THIS" in_actual) - BIA ))" "0"
expect "and is expected again" "$(( $(cell "$M3" in_expected) - BIE ))" "100000"
expect "the window is eight months" "$(qry billing cash_flow | wc -l | tr -d ' ')" "8"
finish
