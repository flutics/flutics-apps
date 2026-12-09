#!/usr/bin/env bash
# Behavior: a deal made for a contact shows on that contact's company, however it was created; older deals are repaired once.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
A=$(uuid); B=$(uuid); C=$(uuid); C2=$(uuid)
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Opp Empresa A $T Ltda\",\"status\":\"active\"}" >/dev/null
act sales save_account "{\"id\":\"$B\",\"legal_name\":\"Opp Empresa B $T Ltda\",\"status\":\"active\"}" >/dev/null
act sales save_contact "{\"id\":\"$C\",\"full_name\":\"Opp Contato $T\",\"email\":\"opp.$T@example.test\"}" >/dev/null
act sales save_contact "{\"id\":\"$C2\",\"full_name\":\"Opp Sem Empresa $T\",\"email\":\"opp2.$T@example.test\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$B\",\"contact_id\":\"$C\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$A\",\"contact_id\":\"$C\",\"is_primary\":true}" >/dev/null
acct() { qry sales pipeline "{\"account_id\":\"$2\"}" | jq -r "select(.id==\"$1\")|.account_id"; }
onpage() { qry sales pipeline "{\"account_id\":\"$2\"}" | jq -r "select(.id==\"$1\")|.id" | wc -l | tr -d ' '; }

O1=$(uuid); O2=$(uuid); O3=$(uuid)
act sales save_opportunity "{\"id\":\"$O1\",\"title\":\"Opp via contato $T\",\"contact_id\":\"$C\"}" >/dev/null
expect "no company given: the contact's primary company is used" "$(acct $O1 $A)" "$A"
act sales save_opportunity "{\"id\":\"$O2\",\"title\":\"Opp outra empresa $T\",\"contact_id\":\"$C\",\"account_id\":\"$B\"}" >/dev/null
expect "an explicit company is kept" "$(acct $O2 $B)" "$B"
act sales create_opportunity "{\"title\":\"Opp create $T\",\"contact_id\":\"$C\"}" >/dev/null
expect "create_opportunity fills it too" "$(qry sales pipeline "{\"account_id\":\"$A\"}" | jq -r "select(.title==\"Opp create $T\")|.account_id")" "$A"
act sales save_opportunity "{\"id\":\"$O3\",\"title\":\"Opp contato sem empresa $T\",\"contact_id\":\"$C2\"}" >/dev/null
expect "a contact without a company leaves it empty" "$(qry sales pipeline | jq -r "select(.id==\"$O3\")|.account_id")" "null"

# company page: the contact's deals show once, even when the company is also set
expect "a deal of another company shows on the contact's other company" "$(onpage $O2 $A)" "1"
expect "...and on its own company once" "$(onpage $O2 $B)" "1"
expect "the deal made via the contact shows once" "$(onpage $O1 $A)" "1"

# backfill: a deal that predates the fix (no company) is repaired once, and repeating changes nothing (needs FLUTICS_PSQL to recreate one)
if [[ -n ${FLUTICS_PSQL:-} ]]; then
  SCHEMA=$($FLUTICS_PSQL -Atc "select schema_name from flutics.apps where slug='sales'")
  $FLUTICS_PSQL -qc "update $SCHEMA.opportunities set account_id = null where id = '$O1'" >/dev/null
  expect "the old deal has no company" "$(qry sales pipeline | jq -r "select(.id==\"$O1\")|.account_id")" "null"
  act sales backfill_opportunity_accounts '{}' >/dev/null
  expect "the backfill sets it" "$(qry sales pipeline | jq -r "select(.id==\"$O1\")|.account_id")" "$A"
  act sales backfill_opportunity_accounts '{}' >/dev/null
  expect "a second run keeps it" "$(qry sales pipeline | jq -r "select(.id==\"$O1\")|.account_id")" "$A"
  expect "a deal without a contact company stays empty" "$(qry sales pipeline | jq -r "select(.id==\"$O3\")|.account_id")" "null"
fi
finish
