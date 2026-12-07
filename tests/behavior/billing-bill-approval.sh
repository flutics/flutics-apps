#!/usr/bin/env bash
# Behavior: bills at or above the approval threshold need an approver before payment (gap E8).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
bill() { qry billing bills_list | jq -r "select(.id==\"$1\")|\"\(.status)/\(.approval)/\(.needs_approval)\""; }
new_bill() { act billing save_bill "{\"id\":\"$1\",\"supplier\":\"Forn Aprov $T\",\"document\":\"NF $T\",\"due_date\":\"2026-12-30\",\"amount_minor\":$2}" >/dev/null; }
OLD=$(qry billing get_settings | jq -r .bill_approval_threshold_minor)
trap 'act billing set_bill_approval_threshold "{\"amount_minor\":$OLD}" >/dev/null' EXIT
expect "approver rights are reported" "$(qry billing can_approve_bills | jq -r .approver)" "true"
act billing set_bill_approval_threshold '{"amount_minor":100000}' >/dev/null
expect "threshold is stored" "$(qry billing get_settings | jq -r .bill_approval_threshold_minor)" "100000"
refused "a negative threshold is refused" act billing set_bill_approval_threshold '{"amount_minor":-1}'

BIG=$(uuid); SMALL=$(uuid)
new_bill "$BIG" 250000; new_bill "$SMALL" 50000
expect "bill over the threshold waits for approval" "$(bill $BIG)" "open/pending/true"
expect "bill under the threshold needs none" "$(bill $SMALL)" "open/pending/false"
refused "unapproved bill over the threshold cannot be paid" act billing pay_bill "{\"id\":\"$BIG\",\"paid_on\":\"2026-12-10\"}"
act billing pay_bill "{\"id\":\"$SMALL\",\"paid_on\":\"2026-12-10\"}" >/dev/null
expect "bill under the threshold is paid" "$(bill $SMALL | cut -d/ -f1)" "paid"
refused "rejecting needs a reason" act billing reject_bill "{\"id\":\"$BIG\",\"reason\":\"  \"}"
act billing approve_bill "{\"id\":\"$BIG\"}" >/dev/null
expect "approved bill" "$(bill $BIG)" "open/approved/true"
refused "an approved bill is not decided twice" act billing reject_bill "{\"id\":\"$BIG\",\"reason\":\"tarde\"}"
act billing save_bill "{\"id\":\"$BIG\",\"supplier\":\"Forn Aprov $T\",\"document\":\"NF $T\",\"due_date\":\"2026-12-30\",\"amount_minor\":260000}" >/dev/null
expect "changing the amount voids the approval" "$(bill $BIG)" "open/pending/true"
act billing approve_bill "{\"id\":\"$BIG\"}" >/dev/null
act billing pay_bill "{\"id\":\"$BIG\",\"paid_on\":\"2026-12-10\"}" >/dev/null
expect "approved bill is paid" "$(bill $BIG | cut -d/ -f1)" "paid"

REJ=$(uuid); new_bill "$REJ" 300000
act billing reject_bill "{\"id\":\"$REJ\",\"reason\":\"Valor acima do pedido\"}" >/dev/null
expect "rejected bill" "$(bill $REJ)" "open/rejected/true"
expect "rejection reason is kept" "$(qry billing bills_list | jq -r "select(.id==\"$REJ\")|.decision_reason")" "Valor acima do pedido"
refused "rejected bill cannot be paid" act billing pay_bill "{\"id\":\"$REJ\",\"paid_on\":\"2026-12-10\"}"

act billing set_bill_approval_threshold '{"amount_minor":0}' >/dev/null
OFF=$(uuid); new_bill "$OFF" 900000
act billing pay_bill "{\"id\":\"$OFF\",\"paid_on\":\"2026-12-10\"}" >/dev/null
expect "threshold 0 turns the rule off" "$(bill $OFF)" "paid/pending/false"
finish
