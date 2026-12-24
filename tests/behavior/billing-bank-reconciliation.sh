#!/usr/bin/env bash
# Behavior: bank statement lines import idempotently and reconcile atomically against invoices and supplier bills.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
line() { jq -nc --arg k "$1" --argjson a "$2" --arg d "T$T $3" '{dedupe_key:$k,fitid:"",date:"2026-12-10",description:$d,amount_minor:$a,currency:"BRL"}'; }
lines() { printf '%s\n' "$@" | jq -sc .; }
row() { qry billing bank_transactions_list | jq -r "select(.dedupe_key==\"$1\")|\"\(.status)/\(.matched_type)\""; }
id_of() { qry billing bank_transactions_list | jq -r "select(.dedupe_key==\"$1\")|.id"; }

CL=$(uuid); act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Banco $T\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"BK-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":100000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2099-01-10\",\"amount_minor\":100000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"BK-$T\"}" | jq -r .id | head -1)
BILL=$(uuid); act billing save_bill "{\"id\":\"$BILL\",\"supplier\":\"Fornecedor Banco $T\",\"document\":\"NF $T\",\"due_date\":\"2099-01-10\",\"amount_minor\":25000}" >/dev/null

K1="k1-$T"; K2="k2-$T"; K3="k3-$T"; K4="k4-$T"; K5="k5-$T"
L=$(lines "$(line $K1 60000 'PIX recebido')" "$(line $K2 60000 'PIX acima do saldo')" "$(line $K3 -25000 'Pagamento fornecedor')" "$(line $K4 -24000 'Valor diferente')" "$(line $K5 -990 'Tarifa')")
act billing import_bank_lines "$(jq -nc --arg l "$L" '{lines:$l}')" >/dev/null
expect "five lines are pending" "$(qry billing bank_transactions_list | jq -r "select(.dedupe_key|endswith(\"-$T\"))|.status" | sort | uniq -c | tr -s ' ' | tr '\n' ';')" " 5 pending;"
act billing import_bank_lines "$(jq -nc --arg l "$L" '{lines:$l}')" >/dev/null
expect "re-import creates no duplicates" "$(qry billing bank_transactions_list | jq -r "select(.dedupe_key|endswith(\"-$T\"))|.id" | wc -l | tr -d ' ')" "5"
refused "a zero amount is refused" act billing import_bank_lines "$(jq -nc --arg l "$(lines "$(line z-$T 0 zero)")" '{lines:$l}')"

targets() { qry billing bank_match_targets | jq -r "select(.id==\"$1\")|\"\(.kind)/\(.open_minor)\""; }
expect "invoice is a match target" "$(targets $INV)" "invoice/100000"
expect "bill is a match target" "$(targets $BILL)" "supplier_bill/25000"

act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K1)\",\"type\":\"invoice\",\"target_id\":\"$INV\"}" >/dev/null
expect "line is reconciled with the invoice" "$(row $K1)" "reconciled/invoice"
expect "invoice keeps the remaining balance" "$(targets $INV)" "invoice/40000"
expect "invoice becomes partial" "$(qry billing invoices_list "{\"q\":\"BK-$T\"}" | jq -r .status | head -1)" "partial"
refused "reconciling the same line twice is refused" act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K1)\",\"type\":\"invoice\",\"target_id\":\"$INV\"}"
refused "a line above the balance is refused" act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K2)\",\"type\":\"invoice\",\"target_id\":\"$INV\"}"
expect "refused line stays pending" "$(row $K2)" "pending/null"
expect "refused line left the balance alone" "$(targets $INV)" "invoice/40000"
refused "an outflow cannot pay an invoice" act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K3)\",\"type\":\"invoice\",\"target_id\":\"$INV\"}"

refused "a bill with a different amount is refused" act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K4)\",\"type\":\"supplier_bill\",\"target_id\":\"$BILL\"}"
act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K3)\",\"type\":\"supplier_bill\",\"target_id\":\"$BILL\"}" >/dev/null
expect "line is reconciled with the bill" "$(row $K3)" "reconciled/supplier_bill"
expect "bill is paid" "$(qry billing bills_list | jq -r "select(.id==\"$BILL\")|.status")" "paid"
refused "a paid bill takes no second line" act billing reconcile_bank_transaction "{\"id\":\"$(id_of $K4)\",\"type\":\"supplier_bill\",\"target_id\":\"$BILL\"}"

act billing ignore_bank_transaction "{\"id\":\"$(id_of $K5)\"}" >/dev/null
expect "fee line is ignored" "$(row $K5)" "ignored/null"
refused "a reconciled line cannot be ignored" act billing ignore_bank_transaction "{\"id\":\"$(id_of $K1)\"}"
act billing restore_bank_transaction "{\"id\":\"$(id_of $K5)\"}" >/dev/null
expect "restored line is pending again" "$(row $K5)" "pending/null"
finish
