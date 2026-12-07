#!/usr/bin/env bash
# Behavior: leads are stored, move through statuses and convert into account, contact and opportunity (gap 2).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
CO="Lead Teste $T"; ID=$(uuid)
act sales save_lead "{\"id\":\"$ID\",\"company\":\"$CO\",\"contact_name\":\"Contato $T\",\"email\":\"c$T@example.test\",\"source\":\"web\",\"interest\":\"Teste\",\"est_value_minor\":125000,\"score\":70}" >/dev/null
st() { qry sales leads_list | jq -r "select(.id==\"$ID\")|.status"; }
expect "new lead starts as new" "$(st)" "new"
if act sales convert_lead "{\"id\":\"$ID\"}" >/dev/null 2>&1; then expect "convert before qualified is refused" "accepted" "refused"; else expect "convert before qualified is refused" "refused" "refused"; fi
expect "still new after refused convert" "$(st)" "new"
act sales set_lead_status "{\"id\":\"$ID\",\"status\":\"contacted\"}" >/dev/null
act sales set_lead_status "{\"id\":\"$ID\",\"status\":\"qualified\"}" >/dev/null
expect "qualified" "$(st)" "qualified"
act sales convert_lead "{\"id\":\"$ID\"}" >/dev/null
expect "converted" "$(st)" "converted"
expect "account created" "$(qry sales accounts_list | jq -r "select(.legal_name==\"$CO\")|.status")" "prospect"
expect "opportunity created with the lead value" "$(qry sales pipeline | jq -r "select(.title|startswith(\"$CO\"))|.value_minor" | head -1)" "125000"
act sales convert_lead "{\"id\":\"$ID\"}" >/dev/null
expect "second convert creates no second account" "$(qry sales accounts_list | jq -r "select(.legal_name==\"$CO\")|.id" | wc -l)" "1"
if act sales set_lead_status "{\"id\":\"$ID\",\"status\":\"new\"}" >/dev/null 2>&1; then expect "converted lead cannot be reopened" "reopened" "refused"; else expect "converted lead cannot be reopened" "refused" "refused"; fi
ID2=$(uuid)
act sales save_lead "{\"id\":\"$ID2\",\"company\":\"$CO B\"}" >/dev/null
if act sales set_lead_status "{\"id\":\"$ID2\",\"status\":\"converted\"}" >/dev/null 2>&1; then expect "status converted only via convert_lead" "accepted" "refused"; else expect "status converted only via convert_lead" "refused" "refused"; fi
finish
