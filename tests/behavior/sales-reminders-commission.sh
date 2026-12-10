#!/usr/bin/env bash
# Behavior: the daily reminders (activities due or overdue, quotes about to expire) are idempotent per day and private; a per-rep commission rate applies to paid order totals.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
msgs() { qry sales reminders_list "{\"limit\":200}" | jq -r ".message" | grep -c "$1" || true; }
A=$(uuid); P=$(uuid); Q=$(uuid)
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Lembrete SA $T\"}" >/dev/null
act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"call\",\"subject\":\"Hoje $T\",\"due_at\":\"$(date -u +%FT%T)Z\"}" >/dev/null
act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"task\",\"subject\":\"Atrasada $T\",\"due_at\":\"$(date -u -d '-3 days' +%FT%T)Z\"}" >/dev/null
act sales log_activity "{\"account_id\":\"$A\",\"kind\":\"task\",\"subject\":\"Futura $T\",\"due_at\":\"$(date -u -d '+5 days' +%FT%T)Z\"}" >/dev/null
act inventory save_item "{\"sku\":\"RM-$T\",\"name\":\"Produto Lembrete $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act sales save_product "{\"id\":\"$P\",\"code\":\"RM-$T\",\"name\":\"Produto Lembrete $T\",\"list_price_minor\":10000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$A\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$P\",\"qty\":1}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\",\"valid_until\":\"$(date -d '+2 days' +%F)\"}" >/dev/null
NUM=$(qry sales quote_detail "{\"quote_id\":\"$Q\"}" | jq -r .number)
act sales send_reminders '{}' >/dev/null
expect "an activity due today is reminded" "$(msgs "Atividade para hoje: Hoje $T")" "1"
expect "an overdue activity is reminded" "$(msgs "Atividade atrasada: Atrasada $T")" "1"
expect "a future activity is not" "$(msgs "Futura $T")" "0"
expect "a quote expiring within the window is reminded" "$(msgs "Orçamento $NUM vence")" "1"
act sales send_reminders '{}' >/dev/null
act sales send_reminders '{"window_days":3}' >/dev/null
expect "running again the same day adds nothing" "$(msgs "Hoje $T")/$(msgs "Atrasada $T")/$(msgs "Orçamento $NUM")" "1/1/1"
expect "reminders start unread" "$(qry sales reminders_list '{"limit":200}' | jq -r "select(.message|test(\"Hoje $T\"))|.read_at // \"unread\"")" "unread"
act sales read_reminders '{}' >/dev/null
expect "reading clears them" "$(qry sales reminders_list '{"limit":200}' | jq -r "select(.message|test(\"Hoje $T\"))|.read_at != null")" "true"
act sales send_reminders '{}' >/dev/null
expect "a rerun after reading does not bring them back unread" "$(qry sales reminders_list '{"limit":200}' | jq -r "select(.message|test(\"Hoje $T\"))|.read_at != null")" "true"
D=$(uuid)
act sales save_quote "{\"id\":\"$D\",\"account_id\":\"$A\"}" >/dev/null
act sales send_reminders '{}' >/dev/null
expect "a draft quote is not reminded" "$(msgs "Orçamento $(qry sales quote_detail "{\"quote_id\":\"$D\"}" | jq -r .number)")" "0"
# Commission: rate on what was paid this month
O=$(uuid); OP=$(uuid)
act sales save_opportunity "{\"id\":\"$OP\",\"title\":\"Com $T\",\"stage\":\"lead\",\"value_minor\":1000}" >/dev/null
ME=$(qry sales pipeline | jq -r "select(.id==\"$OP\")|.owner" | head -1)
[[ -n $ME ]] || { echo "FAIL: no salesperson found"; exit 1; }
row() { qry sales commission_month | jq -r "select(.owner==\"$ME\")|\"\(.paid_minor)/\(.commission_minor)\""; }
RID=$(qry sales commission_month | jq -r "select(.owner==\"$ME\")|.rate_id // empty")
act sales save_commission_rate "{\"id\":\"${RID:-$(uuid)}\",\"owner\":\"$ME\",\"rate_bp\":250}" >/dev/null
PAID0=$(row | cut -d/ -f1) # other tests may already have paid orders this month
act sales save_order "{\"id\":\"$O\",\"account_id\":\"$A\"}" >/dev/null
act sales save_order_line "{\"id\":\"$(uuid)\",\"order_id\":\"$O\",\"line_no\":1,\"product_id\":\"$P\",\"qty\":2,\"unit_price_minor\":10000}" >/dev/null
expect "an unpaid order brings no commission" "$(( $(row | cut -d/ -f1) - PAID0 ))" "0"
act sales set_order_payment_v1 "{\"order_id\":\"$O\",\"paid_minor\":20000,\"paid_at\":\"$(date -u +%FT%T)Z\",\"payments\":1}" >/dev/null
expect "a paid order counts at its net total" "$(( $(row | cut -d/ -f1) - PAID0 ))" "20000"
COM0=$(( $(row | cut -d/ -f2) ))
expect "the commission is 2.5% of everything paid" "$COM0" "$(( ((PAID0 + 20000) * 250 + 5000) / 10000 ))"
expect "a rate over 100% is refused" "$(act sales save_commission_rate "{\"id\":\"$(uuid)\",\"owner\":\"$ME\",\"rate_bp\":10001}" >/dev/null 2>&1 && echo accepted || echo refused)" "refused"
expect "a second rate for the same person is refused" "$(act sales save_commission_rate "{\"id\":\"$(uuid)\",\"owner\":\"$ME\",\"rate_bp\":100}" >/dev/null 2>&1 && echo accepted || echo refused)" "refused"
expect "last month shows none of it" "$(qry sales commission_month "{\"month\":\"$(TZ=America/Sao_Paulo date -d "$(TZ=America/Sao_Paulo date +%Y-%m-01) -1 month" +%F)\"}" | jq -r "select(.owner==\"$ME\")|.paid_minor")" "0"
# Privacy: casey (finance, no sales group, not the owner) sees none of the reminders or rates.
MYREM=$(qry sales reminders_list '{"limit":200}' | wc -l | tr -d ' ')
MYRATE=$(qry sales commission_month | wc -l | tr -d ' ')
if FLUTICS_EMAIL=casey@acme.test login; then
  export FLUTICS_EMAIL=casey@acme.test
  expect "another person sees none of my reminders" "$(qry sales reminders_list '{"limit":200}' | wc -l | tr -d ' ')" "0"
  expect "another person sees none of the commission rates" "$(qry sales commission_month | wc -l | tr -d ' ')" "0"
  expect "another person cannot set a commission rate" "$(act sales save_commission_rate "{\"id\":\"$(uuid)\",\"owner\":\"$ME\",\"rate_bp\":1}" >/dev/null 2>&1 && echo accepted || echo refused)" "refused"
  export FLUTICS_EMAIL=admin@acme.test; login
  [[ $MYREM -gt 0 && $MYRATE -gt 0 ]] && expect "the owner still sees them" "ok" "ok" || expect "the owner still sees them" "none" "ok"
else
  echo "skip: casey@acme.test cannot sign in"
fi
finish
