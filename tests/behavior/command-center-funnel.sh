#!/usr/bin/env bash
# Behavior: Command Center "Volume por estação" moves with one order through confirm, invoice, production, shipping and delivery.
# Counts are compared as deltas against the starting state, so existing data does not matter.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
for app in inventory sales billing production shipping command-center; do
  grep -qw "$app" <<<"$APPS" || { echo "skip: $app not installed"; exit 0; }
done
station() { qry command-center station_volume | jq -r "select(.station==\"$1\")|.count"; }
STATIONS=(negotiation sold billing production shipping delivered)
declare -A BASE
snapshot() { for s in "${STATIONS[@]}"; do BASE[$s]=$(station "$s"); done; }
# delta <station> <expected change> <label>, polling because the event glue is async
delta() {
  local got
  for _ in $(seq 30); do got=$(( $(station "$1") - ${BASE[$1]} )); [[ $got == "$2" ]] && break; sleep 1; done
  expect "$3" "$got" "$2"
}

LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
[[ -n $LOC ]] || { act inventory save_location '{"code":"PRINCIPAL","name":"Principal","kind":"warehouse","reservable":true,"sort":1}' >/dev/null; LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1); }
act inventory save_item "{\"sku\":\"FN-$T\",\"name\":\"Item funil $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act inventory save_item "{\"sku\":\"FM-$T\",\"name\":\"Item feito funil $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
RS=$(qry inventory stock_list "{\"q\":\"FN-$T\"}" | jq -r .id); MK=$(qry inventory stock_list "{\"q\":\"FM-$T\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$RS\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
AC=$(uuid); TERM=$(uuid); P1=$(uuid); P2=$(uuid); Q=$(uuid)
act sales save_payment_term "{\"id\":\"$TERM\",\"name\":\"50/50 funil $T\",\"installments\":[{\"bp\":5000,\"days\":0,\"from\":\"confirm\"},{\"bp\":5000,\"days\":30,\"from\":\"confirm\"}]}" >/dev/null
act sales save_account "{\"id\":\"$AC\",\"legal_name\":\"Funil $T Ltda\",\"status\":\"prospect\",\"payment_term_id\":\"$TERM\"}" >/dev/null
act sales save_product "{\"id\":\"$P1\",\"code\":\"FN-$T\",\"name\":\"Prod revenda $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$RS\",\"list_price_minor\":5000}" >/dev/null
act inventory save_item "{\"sku\":\"FC-$T\",\"name\":\"Peça funil $T\",\"kind\":\"component\",\"uom\":\"un\"}" >/dev/null
CP=$(qry inventory stock_list "{\"q\":\"FC-$T\"}" | jq -r .id)
act sales save_product "{\"id\":\"$P2\",\"code\":\"FM-$T\",\"name\":\"Prod feito $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$MK\",\"list_price_minor\":12000}" >/dev/null

act sales save_bom_line "{\"id\":\"$(uuid)\",\"product_id\":\"$P2\",\"component_item_id\":\"$CP\",\"qty_per\":3,\"uom\":\"un\",\"revision\":1}" >/dev/null

echo "== open opportunity feeds negotiation"
snapshot
act sales create_opportunity_v1 "{\"title\":\"Funil $T\",\"source_key\":\"funnel-$T\",\"source\":\"web\",\"account_id\":\"$AC\"}" >/dev/null
delta negotiation 1 "a new deal adds one to negotiation"

echo "== draft order is not sold yet"
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":2,\"product_id\":\"$P2\",\"qty\":1,\"unit_price_minor\":12000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
O=$(qry sales orders_list '{"limit":200}' | jq -r "select(.quote_id==\"$Q\")|.id")
sleep 1
delta sold 0 "a draft order is not counted as sold"
delta billing 0 "a draft order does not await billing"

echo "== confirmation sells the order and billing invoices it"
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
delta sold 1 "a confirmed order counts as sold"
delta billing 0 "the invoice leaves nothing awaiting billing"

echo "== work order puts it in production"
act sales create_work_orders "{\"order_id\":\"$O\"}" >/dev/null
delta production 1 "an order with an open work order counts in production"

N=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.number")
missing() { qry command-center missing_pieces_alerts | jq -r "select(.order_number==\"$N\")|\"\(.sku)/\(.short_qty|tonumber)\""; }
for _ in $(seq 30); do [[ -n $(missing) ]] && break; sleep 1; done
expect "the unstocked component shows as a missing piece for the order" "$(missing)" "FC-$T/3"

echo "== shipment puts it on the delivery queue"
act shipping create_shipment "{\"title\":\"Remessa $N\",\"sales_order_ref\":\"$N\",\"customer\":\"Funil $T Ltda\",\"client_ref\":\"$(uuid)\"}" >/dev/null
SHID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N\")|.id")
delta shipping 1 "an open shipment counts as awaiting delivery"

echo "== delivery moves it to delivered"
act shipping dispatch_shipment "{\"id\":\"$SHID\"}" >/dev/null
act shipping move_shipment "{\"id\":\"$SHID\",\"stage\":\"entregue\"}" >/dev/null
delta delivered 1 "the delivered order is counted"
delta sold 0 "a delivered order leaves sold"
delta shipping 0 "a delivered order leaves the delivery queue"
delta production 0 "a delivered order leaves production"
finish
