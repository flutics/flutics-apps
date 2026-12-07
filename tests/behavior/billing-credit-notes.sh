#!/usr/bin/env bash
# Behavior: credit notes lower an invoice's open balance and can be voided (gap E9).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
CL=$(uuid); act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente NC $T\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"NC-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":100000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2020-01-10\",\"amount_minor\":60000},{\"due_date\":\"2099-01-10\",\"amount_minor\":40000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"NC-$T\"}" | jq -r .id | head -1)
st() { qry billing invoices_list "{\"q\":\"NC-$T\"}" | jq -r '"\(.status)/\(.overdue_minor)"'; }
opt() { qry billing credit_note_invoices | jq -r "select(.id==\"$INV\")|\"\(.settled_minor)/\(.credited_minor)\""; }
expect "invoice is listed for credit notes" "$(opt)" "0/0"
REF=$(uuid)
act billing issue_credit_note "{\"invoice_id\":\"$INV\",\"amount_minor\":30000,\"reason\":\"Devolucao parcial\",\"client_ref\":\"$REF\"}" >/dev/null
expect "credit counts as settled" "$(opt)" "30000/30000"
act billing issue_credit_note "{\"invoice_id\":\"$INV\",\"amount_minor\":30000,\"reason\":\"Devolucao parcial\",\"client_ref\":\"$REF\"}" >/dev/null
expect "the same client_ref issues one note" "$(qry billing credit_notes_list | jq -r "select(.invoice_id==\"$INV\")|.id" | wc -l | tr -d ' ')" "1"
expect "credit reduces the overdue amount" "$(st)" "partial/30000"
refused "credit above what is left is refused" act billing issue_credit_note "{\"invoice_id\":\"$INV\",\"amount_minor\":80000,\"reason\":\"Demais\",\"client_ref\":\"$(uuid)\"}"
refused "credit needs a reason" act billing issue_credit_note "{\"invoice_id\":\"$INV\",\"amount_minor\":1000,\"reason\":\" \",\"client_ref\":\"$(uuid)\"}"
refused "zero credit is refused" act billing issue_credit_note "{\"invoice_id\":\"$INV\",\"amount_minor\":0,\"reason\":\"x\",\"client_ref\":\"$(uuid)\"}"
refused "an invoice with a credit note cannot be voided" act billing void_invoice "{\"id\":\"$INV\"}"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":70000}" >/dev/null
expect "payment plus credit closes the invoice" "$(st | cut -d/ -f1)" "paid"
NOTE=$(qry billing credit_notes_list | jq -r "select(.invoice_id==\"$INV\")|.id" | head -1)
act billing void_credit_note "{\"id\":\"$NOTE\"}" >/dev/null
expect "voiding the note reopens the balance" "$(st | cut -d/ -f1)" "partial"
expect "voided note no longer counts" "$(opt)" "70000/0"
refused "a voided note cannot be voided again" act billing void_credit_note "{\"id\":\"$NOTE\"}"
finish
