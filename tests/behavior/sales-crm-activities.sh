#!/usr/bin/env bash
# Behavior: activities can be edited and deleted by their author or a manager, and listed by date range for the calendar.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
A=$(uuid); C=$(uuid)
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Cliente Agenda $T\"}" >/dev/null
act sales save_contact "{\"id\":\"$C\",\"full_name\":\"Contato Agenda $T\"}" >/dev/null
act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"call\",\"subject\":\"Ligar $T\",\"due_at\":\"2031-03-10T14:00:00Z\"}" >/dev/null
act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"task\",\"subject\":\"Fora do mês $T\",\"due_at\":\"2031-04-02T09:00:00Z\"}" >/dev/null
row() { qry sales activities_list "{\"account_id\":\"$A\"}" | jq -c "select(.subject|startswith(\"$1\"))"; }
ID=$(row "Ligar" | jq -r .id)
expect "range query returns only activities due inside the window" "$(qry sales activities_list "{\"account_id\":\"$A\",\"due_from\":\"2031-03-01\",\"due_to\":\"2031-04-01\"}" | jq -r .subject | tr '\n' ',')" "Ligar $T,"
act sales update_activity "{\"id\":\"$ID\",\"kind\":\"visit\",\"subject\":\"Reunião $T\",\"notes\":\"Levar amostra\",\"due_at\":\"2031-03-12T10:30:00Z\",\"contact_id\":\"$C\",\"account_id\":\"$A\"}" >/dev/null
expect "edit changes type, subject, notes, date and contact" "$(qry sales activities_list "{\"account_id\":\"$A\"}" | jq -r "select(.id==\"$ID\")|[.kind,.subject,.notes,.due_at[0:16],.contact_id==\"$C\"]|join(\"|\")")" "visit|Reunião $T|Levar amostra|2031-03-12T10:30|true"
act sales update_activity "{\"id\":\"$ID\",\"kind\":\"visit\",\"subject\":\"Reunião $T\",\"done_at\":\"2031-03-12T11:00:00Z\",\"account_id\":\"$A\"}" >/dev/null
expect "marking it done is saved" "$(qry sales activities_list "{\"account_id\":\"$A\"}" | jq -r "select(.id==\"$ID\")|.done_at!=null")" "true"
expect "an unknown activity is refused" "$(fails sales update_activity "{\"id\":\"$(uuid)\",\"kind\":\"note\",\"subject\":\"x\"}")" "rejected"
expect "a blank subject is refused" "$(fails sales update_activity "{\"id\":\"$ID\",\"kind\":\"note\",\"subject\":\"\"}")" "rejected"
# someone else's activity: only a manager (the admin here) may touch it
if FLUTICS_EMAIL=alex@acme.test login 2>/dev/null; then
  export FLUTICS_EMAIL=alex@acme.test
  if [[ $(qry sales can_merge | jq -r .merge) == false ]]; then
    expect "a salesperson cannot edit another person's activity" "$(fails sales update_activity "{\"id\":\"$ID\",\"kind\":\"note\",\"subject\":\"Troca\"}")" "rejected"
    expect "nor delete it" "$(fails sales delete_activity "{\"id\":\"$ID\"}")" "rejected"
    act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"note\",\"subject\":\"Do Alex $T\"}" >/dev/null
    MINE=$(row "Do Alex" | jq -r .id)
    expect "but can delete their own" "$(fails sales delete_activity "{\"id\":\"$MINE\"}")" "accepted"
  else echo "skip: alex@acme.test is a sales manager here"; fi
  export FLUTICS_EMAIL=admin@acme.test; login
else
  echo "skip: alex@acme.test cannot sign in"
fi
act sales delete_activity "{\"id\":\"$ID\"}" >/dev/null
expect "a manager can delete" "$(row "Reunião" | jq -s length)" "0"
finish
