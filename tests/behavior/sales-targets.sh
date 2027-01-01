#!/usr/bin/env bash
# Behavior: a monthly target per salesperson is compared with the value won in the month (gap 13).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
export TZ=America/Sao_Paulo # Sales counts months in this zone
THIS=$(date +%Y-%m-01)
OP=$(uuid)
act sales save_opportunity "{\"id\":\"$OP\",\"title\":\"Meta $T\",\"stage\":\"lead\",\"value_minor\":120000}" >/dev/null
ME=$(qry sales pipeline | jq -r "select(.id==\"$OP\")|.owner" | head -1)
[[ -n $ME ]] || { echo "FAIL: no salesperson found"; exit 1; }
row() { qry sales target_attainment | jq -r "select(.owner==\"$ME\")|\"\(.target_minor)/\(.won_minor)\""; }
TID=$(qry sales target_attainment | jq -r "select(.owner==\"$ME\")|.target_id // empty")
W0=$(row | cut -d/ -f2)
act sales save_target "{\"id\":\"${TID:-$(uuid)}\",\"owner\":\"$ME\",\"period\":\"$THIS\",\"amount_minor\":500000}" >/dev/null
expect "the target is stored for the month" "$(row | cut -d/ -f1)" "500000"
act sales save_opportunity "{\"id\":\"$OP\",\"title\":\"Meta $T\",\"stage\":\"won\"}" >/dev/null
expect "a deal won this month counts toward the target" "$(( $(row | cut -d/ -f2) - W0 ))" "120000"
TID=$(qry sales target_attainment | jq -r "select(.owner==\"$ME\")|.target_id")
act sales save_target "{\"id\":\"$TID\",\"owner\":\"$ME\",\"period\":\"$THIS\",\"amount_minor\":800000}" >/dev/null
expect "saving again changes the target, it does not add one" "$(row | cut -d/ -f1)" "800000"
expect "the previous month does not carry this target" "$(qry sales target_attainment "{\"month\":\"$(date -d "$THIS -1 month" +%F)\"}" | jq -r "select(.owner==\"$ME\")|.target_minor" | head -1 | grep -c '^800000$' || true)" "0"
MID=$(date -d "$THIS +14 days" +%F)
if act sales save_target "{\"id\":\"$(uuid)\",\"owner\":\"$ME\",\"period\":\"$MID\",\"amount_minor\":1}" >/dev/null 2>&1; then expect "a mid-month date does not add a second target" "accepted" "refused"; else expect "a mid-month date does not add a second target" "refused" "refused"; fi
expect "the month still has one target" "$(qry sales target_attainment | jq -r "select(.owner==\"$ME\")|.target_minor")" "800000"
if act sales save_target "{\"id\":\"$(uuid)\",\"owner\":\"$ME\",\"period\":\"$THIS\",\"amount_minor\":-5}" >/dev/null 2>&1; then expect "a negative target is refused" "accepted" "refused"; else expect "a negative target is refused" "refused" "refused"; fi
if act sales save_target "{\"id\":\"$(uuid)\",\"owner\":\"$ME\",\"period\":\"$THIS\",\"amount_minor\":1}" >/dev/null 2>&1; then expect "a second target for the same month is refused" "accepted" "refused"; else expect "a second target for the same month is refused" "refused" "refused"; fi
finish
