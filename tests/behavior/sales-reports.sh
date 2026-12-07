#!/usr/bin/env bash
# Behavior: report queries reflect new opportunities (gap 1). Uses deltas so existing data does not matter.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
NEXT=$(date -d "$(date +%Y-%m-01) +1 month +14 days" +%F)
NEXTM=${NEXT:0:7}
sum_forecast() { qry sales reports_forecast | jq -s "[.[]|select(.month==\"$NEXTM\")|.weighted_minor|tonumber]|add // 0"; }
won() { qry sales reports_by_source | jq -s '[.[]|select(.source=="trade_show")|.won|tonumber]|add // 0'; }
lost() { qry sales reports_by_source | jq -s '[.[]|select(.source=="trade_show")|.lost|tonumber]|add // 0'; }
F0=$(sum_forecast); W0=$(won); L0=$(lost)
act sales save_opportunity "{\"id\":\"$(uuid)\",\"title\":\"Rel aberta $T\",\"stage\":\"proposal\",\"value_minor\":100000,\"probability\":40,\"expected_close\":\"$NEXT\",\"source\":\"trade_show\"}" >/dev/null
expect "weighted forecast grows by value x probability" "$(( $(sum_forecast) - F0 ))" "40000"
OW=$(uuid); OL=$(uuid)
act sales save_opportunity "{\"id\":\"$OW\",\"title\":\"Rel ganha $T\",\"stage\":\"lead\",\"value_minor\":50000,\"source\":\"trade_show\"}" >/dev/null
act sales save_opportunity "{\"id\":\"$OW\",\"title\":\"Rel ganha $T\",\"stage\":\"won\"}" >/dev/null
act sales save_opportunity "{\"id\":\"$OL\",\"title\":\"Rel perdida $T\",\"stage\":\"lost\",\"source\":\"trade_show\"}" >/dev/null
expect "won count by source" "$(( $(won) - W0 ))" "1"
expect "lost count by source" "$(( $(lost) - L0 ))" "1"
expect "funnel is one row" "$(qry sales reports_funnel | wc -l)" "1"
expect "revenue query runs" "$(qry sales reports_revenue >/dev/null && echo ok)" "ok"
finish
