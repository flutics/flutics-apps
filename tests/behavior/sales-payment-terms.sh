#!/usr/bin/env bash
# Behavior: payment terms split an order total into installments (rounding in minor units, remainder on the last one),
# confirm opens the Billing invoice with those installments, and the company gates hold or release Production and Shipping as installments are paid.
# Run after publishing apps/inventory, shipping, production, sales and billing to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Parcelas $T\"}" >/dev/null
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
poll() { local i v; for i in $(seq 40); do v=$("$@"); [[ $v == "$EXPECT" ]] && break; sleep 0.5; done; echo "$v"; } # poll with EXPECT set: the dispatcher is asynchronous

act inventory save_item "{\"sku\":\"PT-$T\",\"name\":\"Item PT $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
mk_term() { local id=$(uuid); act sales save_payment_term "{\"id\":\"$id\",\"name\":\"$1 $T\",\"installments\":$2}" >/dev/null; echo "$id"; }
T3=$(mk_term "30-60-90" '[{"bp":3333,"days":30,"from":"confirm"},{"bp":3333,"days":60,"from":"confirm"},{"bp":3334,"days":90,"from":"confirm"}]')
T2=$(mk_term "50-50" '[{"bp":5000,"days":0,"from":"confirm"},{"bp":5000,"days":0,"from":"promised"}]')

# 1. term math: floor per installment, last absorbs the remainder, sum equals the total
prev() { qry sales payment_term_preview "{\"term_id\":\"$1\",\"total_minor\":$2,\"promised_date\":\"2027-03-01\"}" | jq -r "$3"; }
expect "30/60/90 of 10001" "$(prev "$T3" 10001 .amount_minor | paste -sd,)" "3333,3333,3335"
expect "30/60/90 of 3 cents" "$(prev "$T3" 3 .amount_minor | paste -sd,)" "0,0,3"
expect "50/50 of 10001" "$(prev "$T2" 10001 .amount_minor | paste -sd,)" "5000,5001"
expect "sum equals total" "$(prev "$T3" 99999 .amount_minor | jq -s add)" "99999"
expect "second installment of 50/50 counts from the promised date" "$(prev "$T2" 10000 .due_date | tail -1)" "2027-03-01"
expect "term must sum to 100%" "$(fails sales save_payment_term "{\"id\":\"$(uuid)\",\"name\":\"Ruim $T\",\"installments\":[{\"bp\":4000,\"days\":0,\"from\":\"confirm\"}]}")" "rejected"

# 2. an order with a term: confirm opens a Billing invoice with the same installments
new_order() { # new_order <tag> <total> -> "<order_id> <number>"; the term is $TERM
  local prod=$(uuid) q=$(uuid) ord
  act inventory save_item "{\"sku\":\"$1-$T\",\"name\":\"Item $1 $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
  local fin=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$1-$T\")|.id" | head -1)
  act sales save_product "{\"id\":\"$prod\",\"code\":\"$1-$T\",\"name\":\"Item $1 $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$fin\",\"list_price_minor\":$2}" >/dev/null
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\",\"payment_term_id\":\"$TERM\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":1,\"unit_price_minor\":$2}" >/dev/null
  act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
  act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
  ord=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
  echo "$ord $(qry sales orders_list | jq -r "select(.id==\"$ord\")|.number")"
}
gate() { act sales save_settings "{\"production_gate\":\"$1\",\"production_gate_pct\":${2:-50},\"shipping_gate\":\"$3\"}" >/dev/null; }
op() { qry sales order_payment "{\"order_id\":\"$1\"}" | jq -r "$2"; }
inv_of() { qry billing invoices_list | jq -r "select(.sales_order_id==\"$1\")|.id" | head -1; }
pay_seq() { act billing record_payment "{\"invoice_id\":\"$1\",\"installment_id\":\"$(qry billing installments_list "{\"invoice_id\":\"$1\"}" | jq -r "select(.seq==$2)|.id")\",\"amount_minor\":$3,\"client_ref\":\"$(uuid)\"}" >/dev/null; }
wo_for() { # work order for an order number: creates it, prints its id
  act production create_for_line_v1 "{\"title\":\"OP $1\",\"product\":\"P $T\",\"qty\":1,\"sales_order_ref\":\"$1\",\"sales_order_id\":\"$2\",\"sales_order_line_id\":\"$(uuid)\",\"customer\":\"x\",\"client_ref\":\"$(uuid)\"}" >/dev/null 2>&1
  qry production work_orders_list | jq -r "select(.sales_order_ref==\"$1\")|.id" | head -1
}
stage() { qry production work_orders_list | jq -r "select(.id==\"$1\")|.stage"; }

gate first_installment 50 full
TERM=$T3
read O N < <(new_order A 10001)
expect "draft order shows the term preview" "$(op "$O" '.schedule|length')" "3"
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
for i in $(seq 40); do INV=$(inv_of "$O"); [[ -n $INV ]] && break; sleep 0.5; done
expect "invoice installments match the term" "$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r .amount_minor | paste -sd,)" "3333,3333,3335"
expect "waiting on payment" "$(op "$O" '.payment_hold')" "true"
expect "order status chip data: hold in the list" "$(qry sales orders_list | jq -r "select(.id==\"$O\")|.payment_hold")" "true"

# 3. gate: first installment paid releases production, shipping still needs full payment
W=$(wo_for "$N" "$O")
expect "work order blocked before payment" "$(fails production move_work_order "{\"id\":\"$W\",\"stage\":\"separacao\"}")" "rejected"
pay_seq "$INV" 1 3333
EXPECT=true; for i in $(seq 40); do [[ $(op "$O" '.production_open') == true ]] && break; sleep 0.5; done
expect "first installment opens production" "$(op "$O" '.production_open')" "true"
expect "shipping still held" "$(op "$O" '.shipping_open')" "false"
expect "work order released automatically" "$(for i in $(seq 40); do [[ $(stage "$W") == separacao ]] && break; sleep 0.5; done; stage "$W")" "separacao"
pay_seq "$INV" 2 3333; pay_seq "$INV" 3 3335
for i in $(seq 40); do [[ $(op "$O" '.shipping_open') == true ]] && break; sleep 0.5; done
expect "full payment opens shipping" "$(op "$O" '.shipping_open')" "true"
expect "no longer waiting" "$(op "$O" '.payment_hold')" "false"

# 4. percent gate: 50% of 10000 = 5000, so the 3333 first installment is not enough
gate percent 50 none
read O N < <(new_order B 10000)
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
for i in $(seq 40); do INV=$(inv_of "$O"); [[ -n $INV ]] && break; sleep 0.5; done
pay_seq "$INV" 1 3333; sleep 3
expect "33% is below the 50% gate" "$(op "$O" '.production_open')" "false"
pay_seq "$INV" 2 3333
for i in $(seq 40); do [[ $(op "$O" '.production_open') == true ]] && break; sleep 0.5; done
expect "66% passes the 50% gate" "$(op "$O" '.production_open')" "true"
expect "shipping gate none is open" "$(op "$O" '.shipping_open')" "true"

# 5. gate none and full, and the per-order override
gate none 50 none
read O N < <(new_order C 10000)
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
expect "none: production open with nothing paid" "$(op "$O" '.production_open')" "true"
act sales set_order_gate "{\"order_id\":\"$O\",\"production_gate\":\"full\",\"shipping_gate\":\"full\"}" >/dev/null
expect "override closes production" "$(op "$O" '.production_open')" "false"
expect "override is flagged" "$(op "$O" '.gate_overridden')" "true"
act sales set_order_gate "{\"order_id\":\"$O\",\"production_gate\":\"\",\"shipping_gate\":\"\"}" >/dev/null
expect "empty override returns to the workspace rule" "$(op "$O" '.production_open')" "true"
gate full 50 full
read O N < <(new_order D 10000)
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
expect "full: closed until paid" "$(op "$O" '.production_open')" "false"
expect "unknown gate value is rejected" "$(fails sales set_order_gate "{\"order_id\":\"$O\",\"production_gate\":\"x\"}")" "rejected"
gate none 50 none
finish
