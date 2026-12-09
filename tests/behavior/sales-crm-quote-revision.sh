#!/usr/bin/env bash
# Behavior: a sent quote is revised into a new draft with the same lines; the sent one stays as history and cannot be accepted.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
field() { qry sales quote_detail "{\"quote_id\":\"$1\"}" | jq -r "$2"; }
A=$(uuid); P=$(uuid); Q=$(uuid); N=$(uuid)
FUN0=$(qry sales reports_funnel | jq -r .created)
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Cliente Revisão $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"REV-$T\",\"name\":\"Produto Revisão $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act sales save_product "{\"id\":\"$P\",\"code\":\"REV-$T\",\"name\":\"Produto Revisão $T\",\"list_price_minor\":5000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$A\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$P\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
expect "a draft quote cannot be revised" "$(fails sales revise_quote "{\"quote_id\":\"$Q\",\"new_id\":\"$N\"}")" "rejected"
act sales send_quote "{\"quote_id\":\"$Q\",\"valid_until\":\"$(date -d '+10 days' +%F)\"}" >/dev/null
NUM=$(field "$Q" .number)
act sales revise_quote "{\"quote_id\":\"$Q\",\"new_id\":\"$N\"}" >/dev/null
expect "the revision is a draft numbered -R2" "$(field "$N" '[.status,.number,.revision]|join(",")')" "draft,$NUM-R2,2"
expect "the revision copies the lines and total" "$(qry sales quote_lines_list "{\"quote_id\":\"$N\"}" | jq -r '"\(.qty|tonumber)x\(.unit_price_minor)"'),$(field "$N" .total_minor)" "2x5000,10000"
expect "the sent quote is kept as revised" "$(field "$Q" '.status')" "revised"
expect "the old quote keeps its lines" "$(qry sales quote_lines_list "{\"quote_id\":\"$Q\"}" | jq -s length)" "1"
expect "each side points at the other" "$(field "$N" .revises_number)/$(field "$Q" .revised_by_number)" "$NUM/$NUM-R2"
expect "a repeat with the same new id changes nothing" "$(fails sales revise_quote "{\"quote_id\":\"$Q\",\"new_id\":\"$N\"}")" "accepted"
expect "a repeat made no third quote" "$(qry sales quotes_list "{\"account_id\":\"$A\"}" | jq -s length)" "2"
expect "a revised quote cannot be accepted" "$(fails sales accept_quote "{\"quote_id\":\"$Q\"}")" "rejected"
expect "a revised quote cannot be revised again" "$(fails sales revise_quote "{\"quote_id\":\"$Q\",\"new_id\":\"$(uuid)\"}")" "rejected"
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$N\",\"line_no\":2,\"product_id\":\"$P\",\"qty\":1,\"unit_price_minor\":4000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$N\"}" >/dev/null
act sales revise_quote "{\"quote_id\":\"$N\",\"new_id\":\"$(uuid)\"}" >/dev/null
expect "revising a revision gives -R3 without stacking suffixes" "$(qry sales quotes_list "{\"account_id\":\"$A\"}" | jq -r '.number' | sort | tr '\n' ' ')" "$NUM $NUM-R2 $NUM-R3 "
expect "the revised steps leave notes on the company" "$(qry sales activities_list "{\"account_id\":\"$A\"}" | jq -c 'select(.subject=="Orçamento revisado")' | jq -s length)" "2"
# The funnel counts the live quote once, not every revision: three quotes exist, one is not revised.
expect "the funnel skips revised quotes" "$(( $(qry sales reports_funnel | jq -r .created) - FUN0 ))" "1"
finish
