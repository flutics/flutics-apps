#!/usr/bin/env bash
# Behavior: a sent quote past its validity shows as expired, cannot be accepted until renewed, and a declined quote can be followed up.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
field() { qry sales quote_detail "{\"quote_id\":\"$1\"}" | jq -r "$2"; }
A=$(uuid); P=$(uuid)
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Cliente Validade $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"VAL-$T\",\"name\":\"Produto Validade $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act sales save_product "{\"id\":\"$P\",\"code\":\"VAL-$T\",\"name\":\"Produto Validade $T\",\"list_price_minor\":5000}" >/dev/null
act sales create_opportunity "{\"title\":\"Negócio validade $T\",\"account_id\":\"$A\"}" >/dev/null
OP=$(qry sales pipeline "{\"account_id\":\"$A\"}" | jq -r .id)
mk() { # mk <valid_until>: a sent quote with one line
  local q; q=$(uuid)
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$A\",\"opportunity_id\":\"$OP\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$P\",\"qty\":1,\"unit_price_minor\":5000}" >/dev/null
  [[ -n $1 ]] && act sales send_quote "{\"quote_id\":\"$q\",\"valid_until\":\"$1\"}" >/dev/null
  echo "$q"
}
PAST=$(date -d '-3 days' +%F); FUT=$(date -d '+10 days' +%F)
Q=$(mk "$PAST")
expect "a sent quote past its validity is flagged expired" "$(field "$Q" '.expired')" "true"
expect "the list flags it too" "$(qry sales quotes_list "{\"account_id\":\"$A\"}" | jq -r "select(.id==\"$Q\")|.expired")" "true"
expect "an expired quote cannot be accepted" "$(fails sales accept_quote "{\"quote_id\":\"$Q\"}")" "rejected"
expect "renewing into the past is refused" "$(fails sales renew_quote "{\"quote_id\":\"$Q\",\"valid_until\":\"$PAST\"}")" "rejected"
act sales renew_quote "{\"quote_id\":\"$Q\",\"valid_until\":\"$FUT\"}" >/dev/null
expect "renewing sets the new validity" "$(field "$Q" '[.valid_until[0:10],.expired]|join(",")')" "$FUT,false"
expect "renewing leaves a note on the company" "$(qry sales activities_list "{\"account_id\":\"$A\"}" | jq -c 'select(.subject=="Validade renovada")' | jq -s length)" "1"
expect "a renewed quote can be accepted" "$(fails sales accept_quote "{\"quote_id\":\"$Q\"}")" "accepted"
D=$(mk "")
expect "a draft quote cannot be renewed" "$(fails sales renew_quote "{\"quote_id\":\"$D\",\"valid_until\":\"$FUT\"}")" "rejected"
expect "a draft quote is never expired" "$(field "$D" '.expired')" "false"
# declined quote: the follow-up the screen offers is a task plus the deal marked lost with a reason
R=$(mk "$FUT")
act sales decline_quote "{\"quote_id\":\"$R\"}" >/dev/null
expect "declining marks the quote declined" "$(field "$R" '.status')" "declined"
act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"task\",\"subject\":\"Retomar contato $T\"}" >/dev/null
act sales move_opportunity "{\"id\":\"$OP\",\"stage\":\"lost\",\"lost_reason\":\"price\"}" >/dev/null
expect "the deal is lost with its reason" "$(qry sales pipeline "{\"account_id\":\"$A\"}" | jq -r "select(.id==\"$OP\")|[.stage,.lost_reason]|join(\",\")")" "lost,price"
expect "the follow-up task exists" "$(qry sales activities_list "{\"account_id\":\"$A\"}" | jq -c "select(.subject==\"Retomar contato $T\")" | jq -s length)" "1"
finish
