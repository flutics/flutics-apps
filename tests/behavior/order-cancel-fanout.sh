#!/usr/bin/env bash
# Behavior: cancelling a sales order reaches the other apps. Open work orders are cancelled; an
# unpaid invoice and its installments are voided; a partially paid one keeps the money but stops
# collecting the cancelled remainder; a fully paid invoice keeps its status; and a cancellation
# with delivered goods never voids the invoice (finance must adjust it instead).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Cancelamento $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"CX-$T\",\"name\":\"Item CX $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
FIN=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"CX-$T\")|.id" | head -1)
PROD=$(uuid)
act sales save_product "{\"id\":\"$PROD\",\"code\":\"CX-$T\",\"name\":\"Item CX $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$FIN\",\"list_price_minor\":10000}" >/dev/null
TERM=$(uuid)
act sales save_payment_term "{\"id\":\"$TERM\",\"name\":\"50-50 $T\",\"installments\":[{\"bp\":5000,\"days\":30,\"from\":\"confirm\"},{\"bp\":5000,\"days\":60,\"from\":\"confirm\"}]}" >/dev/null

new_order() { # new_order <tag> -> "<order_id> <number>"
  local q=$(uuid) ord
  act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\",\"payment_term_id\":\"$TERM\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$PROD\",\"qty\":1,\"unit_price_minor\":10000}" >/dev/null
  act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
  act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
  ord=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
  echo "$ord $(qry sales orders_list | jq -r "select(.id==\"$ord\")|.number")"
}
inv_of() { qry billing invoices_list '{"limit":200}' | jq -r "select(.sales_order_id==\"$1\")|.id" | head -1; }
wait_inv() { local i v; for i in $(seq 40); do v=$(inv_of "$1"); [[ -n $v ]] && break; sleep 0.5; done; echo "$v"; }
wait_wo() { local i v; for i in $(seq 40); do v=$(qry production work_orders_list '{"limit":200}' | jq -r "select(.sales_order_ref==\"$1\")|.id" | head -1); [[ -n $v ]] && break; sleep 0.5; done; echo "$v"; }
inv_field() { qry billing invoice_detail "{\"invoice_id\":\"$1\"}" | jq -r ".$2"; }
wait_flag() { local i v; for i in $(seq 40); do v=$(inv_field "$1" order_cancelled_at); [[ $v != null && -n $v ]] && break; sleep 0.5; done; echo "$v"; }
pay() { act billing record_payment "{\"invoice_id\":\"$1\",\"installment_id\":\"$2\",\"amount_minor\":$3,\"client_ref\":\"$(uuid)\"}" >/dev/null; }
inst() { qry billing installments_list "{\"invoice_id\":\"$1\"}" | jq -r "select(.seq==$2)|.status"; }
stage() { qry production work_orders_list '{"limit":200}' | jq -r "select(.id==\"$1\")|.stage"; }

# 1. unpaid invoice: cancellation voids the invoice, its installments and the open work orders
read O N < <(new_order A)
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
INV=$(wait_inv "$O")
act sales create_work_orders "{\"order_id\":\"$O\"}" >/dev/null
W=$(wait_wo "$N")
expect "invoice opened before the cancel" "$([[ -n $INV ]] && echo yes)" "yes"
expect "work order opened before the cancel" "$([[ -n $W ]] && echo yes)" "yes"
act sales cancel_order "{\"order_id\":\"$O\"}" >/dev/null
EXPECT=void; V=''; for i in $(seq 40); do V=$(inv_field "$INV" status); [[ $V == "$EXPECT" ]] && break; sleep 0.5; done
expect "unpaid invoice is voided" "$V" "void"
expect "installments are voided" "$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r .status | sort -u | paste -sd,)" "void"
V=''; for i in $(seq 40); do V=$(stage "$W"); [[ $V == "cancelada" ]] && break; sleep 0.5; done
expect "open work order is cancelled" "$V" "cancelada"
expect "invoice is flagged as a cancelled order" "$([[ $(wait_flag "$INV") != null ]] && echo yes)" "yes"

# 2. partially paid invoice: the money stays, the cancelled remainder stops being collectible
read O2 N2 < <(new_order B)
act sales confirm_order "{\"order_id\":\"$O2\"}" >/dev/null
INV2=$(wait_inv "$O2")
FIRST=$(qry billing installments_list "{\"invoice_id\":\"$INV2\"}" | jq -r 'select(.seq==1)|.id')
pay "$INV2" "$FIRST" 5000
act sales cancel_order "{\"order_id\":\"$O2\"}" >/dev/null
EXPECT=true; F=''; for i in $(seq 40); do F=$(inv_field "$INV2" order_cancelled_at); [[ $F != null && -n $F ]] && break; sleep 0.5; done
expect "partially paid invoice keeps its status" "$(inv_field "$INV2" status)" "partial"
expect "cancelled remainder is voided, not collectible" "$(inst "$INV2" 2)" "void"
expect "no open receivable remains" "$(qry billing receivables_open '{"limit":500}' | jq -r "select(.invoice_id==\"$INV2\")|.amount_minor" | wc -l | tr -d ' ')" "0"
expect "paid invoice is flagged as a cancelled order" "$([[ $F != null ]] && echo yes)" "yes"
expect "paid invoice tells finance what to do" "$(inv_field "$INV2" notes | grep -c 'Pedido cancelado')" "1"

# 3. fully paid invoice: never voided, only flagged
read O3 N3 < <(new_order C)
act sales confirm_order "{\"order_id\":\"$O3\"}" >/dev/null
INV3=$(wait_inv "$O3")
P1=$(qry billing installments_list "{\"invoice_id\":\"$INV3\"}" | jq -r 'select(.seq==1)|.id')
P2=$(qry billing installments_list "{\"invoice_id\":\"$INV3\"}" | jq -r 'select(.seq==2)|.id')
pay "$INV3" "$P1" 5000; pay "$INV3" "$P2" 5000
V=''; for i in $(seq 40); do V=$(inv_field "$INV3" status); [[ $V == "paid" ]] && break; sleep 0.5; done
act sales cancel_order "{\"order_id\":\"$O3\"}" >/dev/null
expect "fully paid invoice stays paid" "$([[ $(wait_flag "$INV3") != null ]] && echo "$(inv_field "$INV3" status)")" "paid"
expect "fully paid invoice is flagged" "$([[ $(inv_field "$INV3" order_cancelled_at) != null ]] && echo yes)" "yes"

# 4. delivered goods: the cancellation must not void the invoice for what already shipped
read O4 N4 < <(new_order D)
act sales confirm_order "{\"order_id\":\"$O4\"}" >/dev/null
INV4=$(wait_inv "$O4")
LINE=$(qry sales order_lines "{\"order_id\":\"$O4\"}" | jq -r .id | head -1)
act sales record_delivery "{\"order_line_id\":\"$LINE\",\"qty\":0.5,\"delivered_on\":\"$(date -u +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
D=''; for i in $(seq 40); do D=$(qry sales order_lines "{\"order_id\":\"$O4\"}" | jq -r .delivered_qty); [[ $D == "0.5" ]] && break; sleep 0.3; done
expect "delivery is recorded before the cancel" "$D" "0.5"
act sales cancel_order "{\"order_id\":\"$O4\"}" >/dev/null
expect "invoice with delivered goods is not voided" "$([[ $(wait_flag "$INV4") != null ]] && echo "$(inv_field "$INV4" status)")" "issued"
expect "delivered invoice keeps its open installment" "$(inst "$INV4" 2)" "open"
expect "note asks finance to adjust a delivered invoice" "$(inv_field "$INV4" notes | grep -c 'entrega parcial')" "1"
finish
