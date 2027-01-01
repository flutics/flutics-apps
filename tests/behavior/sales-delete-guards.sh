#!/usr/bin/env bash
# Behavior: delete_order and delete_opportunity guards and happy paths.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
ACC=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Excluir $T\"}" >/dev/null

# --- delete_order: draft succeeds ---
DORD=$(uuid)
act sales save_order "{\"id\":\"$DORD\",\"account_id\":\"$ACC\"}" >/dev/null
act sales delete_order "{\"order_id\":\"$DORD\"}" >/dev/null
expect "draft order deleted" "$(qry sales orders_list "{\"account_id\":\"$ACC\"}" | jq -r "select(.id==\"$DORD\")|.id // empty")" ""

# --- delete_order: confirmed order rejected ---
prod=$(uuid)
q=$(uuid)
SKU="DEL-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item Del $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .id)
act sales save_product "{\"id\":\"$prod\",\"code\":\"$SKU\",\"name\":\"Prod Del $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$ITEM\",\"list_price_minor\":1000}" >/dev/null
act sales save_quote "{\"id\":\"$q\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$q\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":1,\"unit_price_minor\":1000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$q\"}" >/dev/null
CORD=$(qry sales orders_list | jq -r "select(.quote_id==\"$q\")|.id")
expect "accepted quote produced an order" "$([ -n "$CORD" ] && echo yes)" "yes"
act sales confirm_order "{\"order_id\":\"$CORD\"}" >/dev/null
expect "order is confirmed" "$(qry sales orders_list | jq -r "select(.id==\"$CORD\")|.status")" "confirmed"
expect "confirmed order cannot be deleted" "$(fails sales delete_order "{\"order_id\":\"$CORD\"}")" "rejected"

# --- delete_order: draft with a line deletes the line too ---
q3=$(uuid); L3=$(uuid)
act sales save_quote "{\"id\":\"$q3\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$L3\",\"quote_id\":\"$q3\",\"line_no\":1,\"product_id\":\"$prod\",\"qty\":1,\"unit_price_minor\":1000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$q3\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$q3\"}" >/dev/null
DL=$(qry sales orders_list | jq -r "select(.quote_id==\"$q3\")|.id")
act sales delete_order "{\"order_id\":\"$DL\"}" >/dev/null
expect "draft order with lines deleted" "$(qry sales orders_list | jq -r "select(.id==\"$DL\")|.id // empty")" ""
expect "its lines are gone" "$(qry sales order_lines "{\"order_id\":\"$DL\"}" | jq -r .id | wc -l | tr -d ' ')" "0"

# --- delete_order: payment row blocks delete ---
PORD=$(uuid)
act sales save_order "{\"id\":\"$PORD\",\"account_id\":\"$ACC\"}" >/dev/null
act sales set_order_payment_v1 "{\"order_id\":\"$PORD\",\"paid_minor\":100,\"payments\":1}" >/dev/null
expect "order with payment cannot be deleted" "$(fails sales delete_order "{\"order_id\":\"$PORD\"}")" "rejected"

# --- delete_opportunity: success and activities removed ---
OPP=$(uuid)
act sales save_opportunity "{\"id\":\"$OPP\",\"title\":\"Opp Del $T\"}" >/dev/null
act sales log_activity "{\"opportunity_id\":\"$OPP\",\"account_id\":\"$ACC\",\"kind\":\"task\",\"subject\":\"Tarefa Del $T\"}" >/dev/null
act sales delete_opportunity "{\"id\":\"$OPP\"}" >/dev/null
expect "opportunity deleted from pipeline" "$(qry sales pipeline | jq -r "select(.id==\"$OPP\")|.id // empty")" ""
expect "opportunity activities removed" "$(qry sales activities_list "{\"account_id\":\"$ACC\"}" | jq -r "select(.subject==\"Tarefa Del $T\")|.id // empty")" ""

# --- delete_opportunity: quote link rejected ---
OPP2=$(uuid)
Q2=$(uuid)
act sales save_opportunity "{\"id\":\"$OPP2\",\"title\":\"Opp Quote $T\"}" >/dev/null
act sales save_quote "{\"id\":\"$Q2\",\"account_id\":\"$ACC\",\"opportunity_id\":\"$OPP2\"}" >/dev/null
expect "opportunity with quote cannot be deleted" "$(fails sales delete_opportunity "{\"id\":\"$OPP2\"}")" "rejected"

finish