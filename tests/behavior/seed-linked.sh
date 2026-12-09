#!/usr/bin/env bash
# Behavior: the demo seeds of every app tell one story (orders, production, shipping, invoices share refs).
# Run after a fresh install of all apps (scripts/fresh-install.sh). Skips on a workspace whose seed was changed or turned off.
source "$(dirname "$0")/lib.sh"

ORD=$(qry sales orders_list | jq -s '[.[]|select(.number|test("^PV-[0-9]{2}-[0-9]{4}$"))]')
[[ $(jq length <<<"$ORD") -ge 8 ]] || { echo "skip: linked demo seed not present"; exit 0; }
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

echo "== Command Center pipeline shows the confirmed orders"
expect "pipeline has rows" "$([[ $(qry command-center order_pipeline | wc -l) -ge 5 ]] && echo yes || echo no)" "yes"
finish
