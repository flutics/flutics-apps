#!/usr/bin/env bash
# Behavior: supplier bills can be entered, listed and paid once (gap 3).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ID=$(uuid); SUP="Fornecedor Teste $T"
act billing save_bill "{\"id\":\"$ID\",\"supplier\":\"$SUP\",\"document\":\"NF $T\",\"category\":\"Teste\",\"due_date\":\"2026-12-20\",\"amount_minor\":250000}" >/dev/null
row() { qry billing bills_list | jq -r "select(.id==\"$ID\")|\"\(.status)/\(.paid_on)\""; }
expect "new bill is open" "$(row)" "open/null"
act billing pay_bill "{\"id\":\"$ID\",\"paid_on\":\"2026-12-10\"}" >/dev/null
expect "bill is paid on the given date" "$(row)" "paid/2026-12-10"
if act billing pay_bill "{\"id\":\"$ID\"}" >/dev/null 2>&1; then expect "second payment is refused" "accepted" "refused"; else expect "second payment is refused" "refused" "refused"; fi
expect "paid date unchanged by the refused payment" "$(row)" "paid/2026-12-10"
if act billing save_bill "{\"id\":\"$(uuid)\",\"supplier\":\"X\",\"due_date\":\"2026-12-20\",\"amount_minor\":0}" >/dev/null 2>&1; then expect "zero amount is refused" "accepted" "refused"; else expect "zero amount is refused" "refused" "refused"; fi
if act billing save_bill "{\"id\":\"$ID\",\"supplier\":\"X\",\"due_date\":\"2026-12-20\",\"amount_minor\":10}" >/dev/null 2>&1; then expect "paid bill cannot be rewritten" "accepted" "refused"; else expect "paid bill cannot be rewritten" "refused" "refused"; fi
expect "amount of paid bill unchanged" "$(qry billing bills_list | jq -r "select(.id==\"$ID\")|.amount_minor")" "250000"
finish
