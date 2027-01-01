#!/usr/bin/env bash
# Behavior: income_statement books revenue when an invoice is issued and expense when the bill is lodged (accrual),
# beside what was received and paid (cash). Uses deltas on the current month so existing data does not matter.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
export TZ=America/Sao_Paulo # Billing books months in this zone
THIS=$(date +%Y-%m-01)
cell() { qry billing income_statement | jq -r "select(.month==\"$THIS\")|.$1"; }
R0=$(cell revenue_accrual); C0=$(cell credits_accrual); E0=$(cell expense_accrual); RC0=$(cell revenue_cash); EC0=$(cell expense_cash)
d() { echo $(( $(cell "$1") - $2 )); }

# A bill due next year is an expense now, not a cash payment
B=$(uuid)
act billing save_bill "{\"id\":\"$B\",\"supplier\":\"Resultado $T\",\"due_date\":\"$(date -d '+400 days' +%F)\",\"amount_minor\":7000}" >/dev/null
expect "a lodged bill is an accrual expense this month" "$(d expense_accrual "$E0")" "7000"
expect "and no cash expense yet" "$(d expense_cash "$EC0")" "0"
act billing pay_bill "{\"id\":\"$B\",\"paid_on\":\"$(date +%F)\"}" >/dev/null
expect "paying it adds cash expense, not accrual" "$(d expense_accrual "$E0"),$(d expense_cash "$EC0")" "7000,7000"
B2=$(uuid)
act billing save_bill "{\"id\":\"$B2\",\"supplier\":\"Resultado $T\",\"due_date\":\"$(date -d '+30 days' +%F)\",\"amount_minor\":900}" >/dev/null
act billing void_bill "{\"id\":\"$B2\"}" >/dev/null
expect "a cancelled bill is no expense" "$(d expense_accrual "$E0")" "7000"

# An invoice issued now is revenue now, received only when paid
CL=$(uuid); act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Resultado $T\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"RS-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":50000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"$(date -d '+60 days' +%F)\",\"amount_minor\":50000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"RS-$T\"}" | jq -r .id | head -1)
expect "an issued invoice is accrual revenue at once" "$(d revenue_accrual "$R0")" "50000"
expect "and not cash revenue" "$(d revenue_cash "$RC0")" "0"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":20000}" >/dev/null
expect "a payment adds cash revenue only" "$(d revenue_accrual "$R0"),$(d revenue_cash "$RC0")" "50000,20000"
act billing issue_credit_note "{\"invoice_id\":\"$INV\",\"amount_minor\":5000,\"reason\":\"Desconto $T\"}" >/dev/null
expect "a credit note is deducted from accrual revenue" "$(d credits_accrual "$C0")" "5000"
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"RV-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":3000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"$(date -d '+60 days' +%F)\",\"amount_minor\":3000}]}" >/dev/null
act billing void_invoice "{\"invoice_id\":\"$(qry billing invoices_list "{\"q\":\"RV-$T\"}" | jq -r .id | head -1)\"}" >/dev/null
expect "a voided invoice is no revenue" "$(d revenue_accrual "$R0")" "50000"
expect "the window is six months, ending this month" "$(qry billing income_statement | jq -rs '"\(length),\(.[-1].month)"')" "6,$THIS"
# The issue date, not the day the bill was typed in, picks the accrual month; it defaults to today and can be edited
PREV=$(date -d "$THIS -2 month" +%F)
PX0=$(qry billing income_statement | jq -r "select(.month==\"$PREV\")|.expense_accrual")
BI=$(uuid)
act billing save_bill "{\"id\":\"$BI\",\"supplier\":\"Emissao $T\",\"due_date\":\"$(date -d '+30 days' +%F)\",\"amount_minor\":1100,\"issued_on\":\"$(date -d "$PREV +14 days" +%F)\"}" >/dev/null
expect "a bill issued two months ago is that month's expense" "$(qry billing income_statement | jq -r "select(.month==\"$PREV\")|.expense_accrual - $PX0")" "1100"
expect "and not this month's" "$(d expense_accrual "$E0")" "7000"
expect "the issue date is stored" "$(qry billing bills_list | jq -r "select(.id==\"$BI\")|.issued_on")" "$(date -d "$PREV +14 days" +%F)"
act billing save_bill "{\"id\":\"$BI\",\"supplier\":\"Emissao $T\",\"due_date\":\"$(date -d '+30 days' +%F)\",\"amount_minor\":1100}" >/dev/null
expect "an edit without a date keeps the issue date" "$(qry billing bills_list | jq -r "select(.id==\"$BI\")|.issued_on")" "$(date -d "$PREV +14 days" +%F)"
act billing save_bill "{\"id\":\"$BI\",\"supplier\":\"Emissao $T\",\"due_date\":\"$(date -d '+30 days' +%F)\",\"amount_minor\":1100,\"issued_on\":\"$(TZ=America/Sao_Paulo date +%F)\"}" >/dev/null
expect "editing the issue date moves the expense" "$(d expense_accrual "$E0"),$(qry billing income_statement | jq -r "select(.month==\"$PREV\")|.expense_accrual - $PX0")" "8100,0"
BD=$(uuid)
act billing save_bill "{\"id\":\"$BD\",\"supplier\":\"Emissao $T\",\"due_date\":\"$(date -d '+30 days' +%F)\",\"amount_minor\":500}" >/dev/null
expect "no issue date means today" "$(qry billing bills_list | jq -r "select(.id==\"$BD\")|.issued_on")" "$(TZ=America/Sao_Paulo date +%F)"
finish
