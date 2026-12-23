#!/usr/bin/env bash
# Behavior: per-invoice overdue payment reminder with 24h cooldown and recipient checks.
# Needs apps/billing published.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ensure_email_from

CL=$(uuid); TO="lembrete$T@example.test"
act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Lembrete $T\",\"email\":\"$TO\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"LR-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":10000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2020-06-15\",\"amount_minor\":10000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"LR-$T\"}" | jq -r .id | head -1)
NUM=$(qry billing invoices_list "{\"q\":\"LR-$T\"}" | jq -r .number | head -1)

echo "== reminder is queued for overdue issued invoice"
act billing send_overdue_reminder "{\"invoice_id\":\"$INV\",\"to_email\":\"$TO\",\"number\":\"$NUM\",\"due_date\":\"15/06/2020\",\"days_overdue\":2000,\"balance\":\"BRL 100,00\"}" >/dev/null
expect "log row is queued" "$(qry billing invoice_emails_list "{\"invoice_id\":\"$INV\"}" | jq -r '"\(.status)/\(.to_email)"' | head -1)" "queued/$TO"
expect "core queued the message" "$(outbox_subject "$TO")" "Lembrete de pagamento — Fatura $NUM"
expect "invoice tracks reminder time" "$(qry billing invoice_detail "{\"invoice_id\":\"$INV\"}" | jq -r '(.last_reminded_at != null) and (.reminder_count >= 1)')" "true"

echo "== second call within 24h is refused"
if act billing send_overdue_reminder "{\"invoice_id\":\"$INV\",\"to_email\":\"$TO\",\"number\":\"$NUM\",\"due_date\":\"15/06/2020\",\"days_overdue\":2000,\"balance\":\"BRL 100,00\"}" >/dev/null 2>&1; then
  expect "cooldown refused" "accepted" "refused"
else
  expect "cooldown refused" "refused" "refused"
fi
expect "still one queued e-mail" "$(qry billing invoice_emails_list "{\"invoice_id\":\"$INV\"}" | wc -l | tr -d ' ')" "1"

echo "== paid invoice is refused"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":10000,\"method\":\"pix\"}" >/dev/null
if act billing send_overdue_reminder "{\"invoice_id\":\"$INV\",\"to_email\":\"$TO\",\"number\":\"$NUM\",\"due_date\":\"15/06/2020\",\"days_overdue\":2000,\"balance\":\"BRL 100,00\"}" >/dev/null 2>&1; then
  expect "paid refused" "accepted" "refused"
else
  expect "paid refused" "refused" "refused"
fi

echo "== stranger recipient is refused"
CL2=$(uuid); TO2="outro$T@example.test"
act billing save_client "{\"id\":\"$CL2\",\"legal_name\":\"Outro $T\",\"email\":\"$TO2\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL2\",\"order_number\":\"LR2-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":5000,\"description\":\"X\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2020-01-01\",\"amount_minor\":5000}]}" >/dev/null
INV2=$(qry billing invoices_list "{\"q\":\"LR2-$T\"}" | jq -r .id | head -1)
NUM2=$(qry billing invoices_list "{\"q\":\"LR2-$T\"}" | jq -r .number | head -1)
if act billing send_overdue_reminder "{\"invoice_id\":\"$INV2\",\"to_email\":\"$TO\",\"number\":\"$NUM2\",\"due_date\":\"01/01/2020\",\"days_overdue\":100,\"balance\":\"BRL 50,00\"}" >/dev/null 2>&1; then
  expect "stranger refused" "accepted" "refused"
else
  expect "stranger refused" "refused" "refused"
fi
finish