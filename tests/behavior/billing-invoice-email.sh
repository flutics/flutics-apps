#!/usr/bin/env bash
# Behavior: an invoice downloads as a core PDF and is e-mailed to its client; every attempt is recorded with status and time.
# Needs apps/billing published; the invoice document is declared here (scripts/declare-documents.sh).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
"$(dirname "$0")/../../scripts/declare-documents.sh" billing "$FLUTICS_WORKSPACE" invoice invoice_document fatura.pdf >/dev/null
ensure_email_from

CL=$(uuid); TO="fatura$T@example.test"
act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Fatura PDF $T\",\"email\":\"$TO\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"EM-$T\",\"lines\":[{\"qty\":2,\"unit_price_minor\":5000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2099-01-10\",\"amount_minor\":10000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"EM-$T\"}" | jq -r .id | head -1)
NUM=$(qry billing invoices_list "{\"q\":\"EM-$T\"}" | jq -r .number | head -1)

echo "== the invoice document is a PDF"
expect "document data carries the total" "$(qry billing invoice_document "{\"id\":\"$INV\"}" | jq -r '"\(.number)/\(.total)"' | head -1)" "$NUM/BRL 100.00"
expect "core renders it as a PDF" "$(render_pdf billing invoice "$INV")" "%PDF-1.4"

echo "== e-mail to the client is queued and recorded"
act billing email_invoice "{\"invoice_id\":\"$INV\",\"to_email\":\"$TO\",\"number\":\"$NUM\",\"summary\":\"Servico 2 x 50,00\"}" >/dev/null
expect "log row is queued for the client" "$(qry billing invoice_emails_list "{\"invoice_id\":\"$INV\"}" | jq -r '"\(.status)/\(.to_email)/\(.at != null)"')" "queued/$TO/true"
expect "core queued the message" "$(outbox_subject "$TO")" "Fatura $NUM"

echo "== a stranger address is refused and not recorded"
if act billing email_invoice "{\"invoice_id\":\"$INV\",\"to_email\":\"estranho$T@example.test\",\"number\":\"$NUM\",\"summary\":\"x\"}" >/dev/null 2>&1; then expect "stranger refused" "accepted" "refused"; else expect "stranger refused" "refused" "refused"; fi
expect "still one log row" "$(qry billing invoice_emails_list "{\"invoice_id\":\"$INV\"}" | wc -l | tr -d ' ')" "1"

echo "== a failed attempt is recorded with its reason"
act billing log_invoice_email_failure "{\"invoice_id\":\"$INV\",\"to_email\":\"$TO\",\"detail\":\"sem servidor de e-mail\"}" >/dev/null
expect "newest row is the failure" "$(qry billing invoice_emails_list "{\"invoice_id\":\"$INV\"}" | jq -r '"\(.status)/\(.detail)"' | head -1)" "failed/sem servidor de e-mail"
if act billing log_invoice_email_failure "{\"invoice_id\":\"$INV\",\"to_email\":\"estranho$T@example.test\",\"detail\":\"x\"}" >/dev/null 2>&1; then expect "forged failure refused" "accepted" "refused"; else expect "forged failure refused" "refused" "refused"; fi
finish
