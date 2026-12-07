#!/usr/bin/env bash
# Behavior: snoozing and closing a conversation work without a client_ref (traps D9).
source "$(dirname "$0")/lib.sh"
act inbox seed_demo '{}' >/dev/null 2>&1 || true
CV=$(qry inbox conversations_queue | jq -r '.id' | head -1)
[[ -n $CV ]] || { echo "FAIL: no open conversation to test with"; exit 1; }
act inbox snooze_conversation "{\"conversation_id\":\"$CV\",\"snoozed_until\":\"2099-01-01T12:00:00Z\"}" >/dev/null
expect "snooze without client_ref" "$(qry inbox conversations_queue | jq -r "select(.id==\"$CV\")|.status")" "snoozed"
act inbox close_conversation "{\"conversation_id\":\"$CV\"}" >/dev/null
expect "close without client_ref" "$(qry inbox conversations_queue '{"closed":true}' | jq -r "select(.id==\"$CV\")|.status")" "closed"
finish
