#!/usr/bin/env bash
# Behavior: an order line for an item with no stock shows its shortage (order_availability, per line).
# Run after publishing apps/sales and apps/inventory to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
act inventory save_item "{\"sku\":\"SS-$T\",\"name\":\"Falta $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"SS-$T\")|.id" | head -1)
ACC=$(uuid); PROD=$(uuid); Q=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Falta $T\"}" >/dev/null
act sales save_product "{\"id\":\"$PROD\",\"code\":\"SS-$T\",\"name\":\"Produto Falta $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$ITEM\",\"list_price_minor\":1000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$PROD\",\"qty\":3,\"unit_price_minor\":1000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
ORDER=$(qry sales orders_list | jq -r "select(.quote_id==\"$Q\")|.id")
act sales confirm_order "{\"order_id\":\"$ORDER\"}" >/dev/null
short() { qry sales order_availability "{\"order_id\":\"$ORDER\"}" | jq -r '"\(.short_qty)"' | head -1; }
expect "line is 3 short with no stock" "$(short)" "3"
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ITEM\",\"to_location_id\":\"$LOC\",\"qty\":3,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$ORDER\",\"revision\":1,\"source_key\":\"ss-$T\",\"payload\":[{\"sales_order_line_id\":\"$(qry sales order_availability "{\"order_id\":\"$ORDER\"}" | jq -r .order_line_id | head -1)\",\"item_id\":\"$ITEM\",\"qty\":3}]}" >/dev/null
expect "no shortage once stock is reserved" "$(short)" "0"
finish
