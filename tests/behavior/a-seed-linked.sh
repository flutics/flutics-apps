#!/usr/bin/env bash
# Behavior: the demo seeds of every app tell one story (orders, production, shipping, invoices share refs).
# Run after a fresh install of all apps (scripts/fresh-install.sh). Skips on a workspace whose seed was changed or turned off.
source "$(dirname "$0")/lib.sh"

# The suite shares one workspace and sales-sample-billing-segment.sh clears the demo seed (soft-deleting the
# fixture rows), so gate on the seeded orders themselves: their ids are the b0010000- fixture ids.
ORD=$(qry sales orders_list '{"limit":200}' | jq -s '.')
[[ $(jq '[.[]|select(.id|test("^b0010000-0000-4000-8000-0000000000[0-9]{2}$"))]|length' <<<"$ORD") -ge 8 ]] \
  || { echo "skip: linked demo seed not present"; exit 0; }
NUMS=$(jq -r '.[].number' <<<"$ORD" | sort)

echo "== every order ref used by another app is a Sales order"
for spec in "production work_orders_list" "shipping shipments_list" "billing invoices_list"; do
  set -- $spec
  REFS=$(qry "$1" "$2" | jq -r '(.sales_order_ref // .sales_order_number // empty)|select(test("^PV-"))' | sort -u)
  expect "$1 rows carry an order ref" "$([[ -n $REFS ]] && echo yes || echo no)" "yes"
  BAD=$(qry "$1" "$2" | jq -r '(.sales_order_ref // .sales_order_number // empty)|select(test("^PV-"))' | sort -u | comm -23 - <(echo "$NUMS") | wc -l)
  expect "$1 refs missing in Sales" "$BAD" "0"
done

echo "== billing clients link to Sales accounts; open installments have a due date"
expect "clients without sales_account_id" "$(qry billing clients_list | jq -s '[.[]|select(.id|startswith("9c01"))|select(.sales_account_id==null)]|length')" "0"
expect "open installments without due_date" "$(qry billing receivables_open | jq -s '[.[]|select(.due_date==null)]|length')" "0"

echo "== seeded invoices: lines add up to the total, every installment has a due date, won deals carry a value"
for INV in $(qry billing invoices_list | jq -r 'select(.id|startswith("9a01"))|.id'); do
  BAD=$(( $(qry billing invoices_list | jq -r "select(.id==\"$INV\")|.total_minor") - $(qry billing invoice_lines_list "{\"invoice_id\":\"$INV\"}" | jq -s 'map(.line_total_minor|tonumber)|add // 0') ))
  expect "invoice $INV lines match its total" "$BAD" "0"
done
expect "won opportunities without a value" "$(qry sales pipeline | jq -s '[.[]|select(.stage=="won" and ((.value_minor // 0)|tonumber)==0)]|length')" "0"

echo "== Command Center pipeline shows the confirmed orders"
expect "pipeline has rows" "$([[ $(qry command-center order_pipeline | wc -l) -ge 5 ]] && echo yes || echo no)" "yes"
finish
