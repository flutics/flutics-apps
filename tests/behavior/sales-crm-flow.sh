#!/usr/bin/env bash
# Behavior: lead -> customer -> quote -> order keeps one customer, its history and honest pipeline stages.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
CO="Fluxo Teste $T"; AID=$(uuid); LID=$(uuid)
opp() { qry sales pipeline | jq -r "select(.id==\"$1\")|.$2"; }
act sales save_account "{\"id\":\"$AID\",\"legal_name\":\"$CO\",\"status\":\"prospect\"}" >/dev/null
act sales save_lead "{\"id\":\"$LID\",\"company\":\"  ${CO,,} \",\"contact_name\":\"Pessoa $T\",\"email\":\"fluxo$T@example.test\",\"interest\":\"Pendentes\",\"est_value_minor\":9000}" >/dev/null
act sales set_lead_status "{\"id\":\"$LID\",\"status\":\"discarded\"}" >/dev/null
expect "discarded lead can be reopened" "$(act sales set_lead_status "{\"id\":\"$LID\",\"status\":\"new\"}" >/dev/null 2>&1 && echo ok || echo refused)" "ok"
act sales set_lead_status "{\"id\":\"$LID\",\"status\":\"qualified\"}" >/dev/null
act sales convert_lead "{\"id\":\"$LID\"}" >/dev/null
expect "existing customer reused, not duplicated" "$(qry sales accounts_list | jq -r "select(.legal_name|ascii_downcase|gsub(\"^ +| +\$\";\"\")==\"${CO,,}\")|.id" | wc -l | tr -d ' ')" "1"
OID=$(qry sales pipeline | jq -r "select(.account_id==\"$AID\")|.id" | head -1)
expect "deal sits on the existing customer" "$([[ -n $OID ]] && echo yes)" "yes"
expect "conversion keeps the enquiry as history" "$(qry sales activities_list "{\"account_id\":\"$AID\"}" | jq -r 'select(.subject=="Lead convertido")|.notes' | grep -c Pendentes)" "1"
expect "conversion leaves a follow-up task" "$(qry sales activities_list "{\"account_id\":\"$AID\"}" | jq -r 'select(.kind=="task" and .done_at==null and .due_at!=null)|.id' | wc -l | tr -d ' ')" "1"
Q=$(uuid); P=$(uuid)
act inventory save_item "{\"sku\":\"FLX-$T\",\"name\":\"Produto Fluxo $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act sales save_product "{\"id\":\"$P\",\"code\":\"FLX-$T\",\"name\":\"Produto Fluxo $T\",\"list_price_minor\":9000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$AID\",\"opportunity_id\":\"$OID\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$P\",\"qty\":1,\"unit_price_minor\":9000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
expect "sending the quote moves the deal to proposal" "$(opp "$OID" stage)" "proposal"
if act sales move_opportunity "{\"id\":\"$OID\",\"stage\":\"lost\"}" >/dev/null 2>&1; then expect "loss without reason is refused" "accepted" "refused"; else expect "loss without reason is refused" "refused" "refused"; fi
act sales move_opportunity "{\"id\":\"$OID\",\"stage\":\"lost\",\"lost_reason\":\"Preço\"}" >/dev/null
expect "lost deal has no weight" "$(opp "$OID" probability)" "0"
act sales move_opportunity "{\"id\":\"$OID\",\"stage\":\"proposal\",\"lost_reason\":null}" >/dev/null
expect "reopened deal gets weight back" "$(opp "$OID" probability)" "25"
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
expect "accepted quote wins the deal" "$(opp "$OID" stage)" "won"
expect "won deal has full weight" "$(qry sales pipeline | jq -r "select(.id==\"$OID\")|.probability")" "100"
expect "customer becomes active" "$(qry sales accounts_list | jq -r "select(.id==\"$AID\")|.status")" "active"
finish
