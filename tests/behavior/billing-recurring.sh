#!/usr/bin/env bash
# Behavior: recurring invoice templates generate idempotent invoices and advance next_run.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
CL=$(uuid); act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Rec $T\"}" >/dev/null
TID=$(uuid)
RUN=$(date +%Y-%m-01)
act billing save_invoice_template "{\"id\":\"$TID\",\"client_id\":\"$CL\",\"name\":\"Modelo $T\",\"frequency\":\"monthly\",\"next_run\":\"$RUN\",\"due_days\":30,\"lines\":[{\"description\":\"Servico\",\"qty\":1,\"unit_price_minor\":50000,\"line_no\":1}]}" >/dev/null
expect "list shows total" "$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID\")|.total_minor")" "50000"
act billing generate_from_template "{\"template_id\":\"$TID\",\"expected_run\":\"$RUN\"}" >/dev/null
INV=$(qry billing invoices_list | jq -r "select(.client_id==\"$CL\")|.id" | head -1)
expect "invoice total matches template" "$(qry billing invoices_list | jq -r "select(.id==\"$INV\")|.total_minor")" "50000"
expect "invoice is issued" "$(qry billing invoices_list | jq -r "select(.id==\"$INV\")|.status")" "issued"
NRUN=$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID\")|.next_run")
[[ $NRUN != "$RUN" ]] && expect "next_run advanced after monthly generate" "ok" "ok" || { echo "FAIL next_run advanced: still $RUN"; FAILS=$((FAILS+1)); }
C0=$(qry billing invoices_list | jq -r "select(.client_id==\"$CL\")|.id" | wc -l | tr -d ' ')
refused "same expected_run is refused" act billing generate_from_template "{\"template_id\":\"$TID\",\"expected_run\":\"$RUN\"}"
C1=$(qry billing invoices_list | jq -r "select(.client_id==\"$CL\")|.id" | wc -l | tr -d ' ')
expect "retry creates no second invoice" "$C1" "$C0"
refused "stale expected_run save refused" act billing save_invoice_template "{\"id\":\"$TID\",\"client_id\":\"$CL\",\"name\":\"Modelo $T\",\"frequency\":\"monthly\",\"next_run\":\"$RUN\",\"due_days\":30,\"expected_run\":\"$RUN\",\"lines\":[{\"description\":\"Servico\",\"qty\":1,\"unit_price_minor\":50000,\"line_no\":1}]}"
expect "next_run unchanged after stale save" "$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID\")|.next_run")" "$NRUN"
act billing save_invoice_template "{\"id\":\"$TID\",\"client_id\":\"$CL\",\"name\":\"Modelo alterado $T\",\"frequency\":\"monthly\",\"next_run\":\"$NRUN\",\"due_days\":30,\"expected_run\":\"$NRUN\",\"lines\":[{\"description\":\"Servico\",\"qty\":1,\"unit_price_minor\":50000,\"line_no\":1}]}" >/dev/null
expect "edit with current expected_run" "$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID\")|.name")" "Modelo alterado $T"

# anchor_day 31: Jan -> last Feb day -> Mar 31
TID2=$(uuid)
act billing save_invoice_template "{\"id\":\"$TID2\",\"client_id\":\"$CL\",\"name\":\"Jan31 $T\",\"frequency\":\"monthly\",\"next_run\":\"2025-01-31\",\"due_days\":7,\"lines\":[{\"description\":\"x\",\"qty\":1,\"unit_price_minor\":100,\"line_no\":1}]}" >/dev/null
act billing generate_from_template "{\"template_id\":\"$TID2\",\"expected_run\":\"2025-01-31\"}" >/dev/null
NR2=$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID2\")|.next_run")
expect "Jan31 monthly -> Feb last day" "$NR2" "2025-02-28"
act billing generate_from_template "{\"template_id\":\"$TID2\",\"expected_run\":\"$NR2\"}" >/dev/null
NR3=$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID2\")|.next_run")
expect "then -> Mar 31" "$NR3" "2025-03-31"

TID3=$(uuid)
act billing save_invoice_template "{\"id\":\"$TID3\",\"client_id\":\"$CL\",\"name\":\"Q $T\",\"frequency\":\"quarterly\",\"next_run\":\"2025-04-10\",\"due_days\":10,\"lines\":[{\"description\":\"q\",\"qty\":2,\"unit_price_minor\":250,\"line_no\":1}]}" >/dev/null
act billing generate_from_template "{\"template_id\":\"$TID3\",\"expected_run\":\"2025-04-10\"}" >/dev/null
expect "quarterly advance" "$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID3\")|.next_run")" "2025-07-10"

TID4=$(uuid)
act billing save_invoice_template "{\"id\":\"$TID4\",\"client_id\":\"$CL\",\"name\":\"Y $T\",\"frequency\":\"yearly\",\"next_run\":\"2024-05-20\",\"due_days\":5,\"lines\":[{\"description\":\"y\",\"qty\":1,\"unit_price_minor\":999,\"line_no\":1}]}" >/dev/null
act billing generate_from_template "{\"template_id\":\"$TID4\",\"expected_run\":\"2024-05-20\"}" >/dev/null
expect "yearly advance" "$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID4\")|.next_run")" "2025-05-20"

act billing delete_invoice_template "{\"id\":\"$TID\"}" >/dev/null
expect "delete removes from list" "$(qry billing invoice_templates_list | jq -r "select(.id==\"$TID\")|.id" | wc -l | tr -d ' ')" "0"
finish