#!/usr/bin/env bash
# Behavior: clear_sample_data removes only the fixture campaigns and leaves a campaign a person created.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
grep -qw marketing <<<"$APPS" || { echo "skip: marketing not installed"; exit 0; }

REF=$(uuid)
act marketing seed_demo '{}' >/dev/null
act marketing create_campaign "{\"title\":\"Teste preservar $T\",\"client_ref\":\"$REF\"}" >/dev/null
expect "fixture campaign present before clear" "$(qry marketing campaigns_list | jq -r 'select(.title=="Coleção Aurora · lançamento")|.title' | head -1)" "Coleção Aurora · lançamento"

act marketing clear_sample_data '{}' >/dev/null
expect "fixture campaign removed" "$(qry marketing campaigns_list | jq -r 'select(.title=="Coleção Aurora · lançamento")|.title' | head -1)" ""
expect "person-created campaign preserved" "$(qry marketing campaigns_list | jq -r "select(.title==\"Teste preservar $T\")|.title" | head -1)" "Teste preservar $T"

finish
