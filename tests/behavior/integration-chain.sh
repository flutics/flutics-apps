#!/usr/bin/env bash
# Behavior: one customer order created from scratch walks through every app and each record links to the next.
# supplier+item -> contact -> company -> opportunity -> quote -> order -> installments -> invoice -> reservation
# -> work order -> shipment with lines -> payment -> Command Center. Needs all apps published; skips otherwise.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
for app in inventory sales billing production shipping command-center; do
  grep -qw "$app" <<<"$APPS" || { echo "skip: $app not installed"; exit 0; }
done
# Event glue (order confirmed -> invoice, payment -> order) is async, so those steps poll for up to 20 s.

echo "== inventory: new supplier and item, linked and stocked"
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
# A fresh install has no stock location: create the first one like the Inventory screen does.
[[ -n $LOC ]] || { act inventory save_location '{"code":"PRINCIPAL","name":"Principal","kind":"warehouse","reservable":true,"sort":1}' >/dev/null; LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1); }
SUP=$(uuid); act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"Forn Cadeia $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"CH-$T\",\"name\":\"Item revenda $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act inventory save_item "{\"sku\":\"CM-$T\",\"name\":\"Item feito $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
RS=$(qry inventory stock_list "{\"q\":\"CH-$T\"}" | jq -r .id); MK=$(qry inventory stock_list "{\"q\":\"CM-$T\"}" | jq -r .id)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$RS\",\"price_minor\":3000,\"moq\":1}" >/dev/null
expect "item lists its new supplier" "$(qry inventory item_suppliers "{\"item_id\":\"$RS\"}" | jq -r .supplier_id)" "$SUP"
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$RS\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null

echo "== sales: contact -> company -> opportunity -> quote -> order"
CT=$(uuid); AC=$(uuid); TERM=$(uuid); P1=$(uuid); P2=$(uuid); Q=$(uuid)
act sales save_contact "{\"id\":\"$CT\",\"full_name\":\"Contato Cadeia $T\",\"email\":\"cadeia$T@example.test\"}" >/dev/null
act sales save_payment_term "{\"id\":\"$TERM\",\"name\":\"30/70 $T\",\"installments\":[{\"bp\":3000,\"days\":0,\"from\":\"confirm\"},{\"bp\":7000,\"days\":30,\"from\":\"confirm\"}]}" >/dev/null
act sales save_account "{\"id\":\"$AC\",\"legal_name\":\"Empresa Cadeia $T Ltda\",\"trade_name\":\"Cadeia $T\",\"status\":\"prospect\",\"payment_term_id\":\"$TERM\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$AC\",\"contact_id\":\"$CT\",\"role\":\"buyer\",\"is_primary\":true}" >/dev/null
act sales create_opportunity_v1 "{\"title\":\"Oportunidade Cadeia $T\",\"source_key\":\"chain-$T\",\"source\":\"web\",\"account_id\":\"$AC\",\"contact_id\":\"$CT\"}" >/dev/null
OPP=$(qry sales pipeline | jq -r "select(.account_id==\"$AC\")|.id")
expect "opportunity carries the contact" "$(qry sales pipeline | jq -r "select(.id==\"$OPP\")|.contact_name")" "Contato Cadeia $T"
act sales save_product "{\"id\":\"$P1\",\"code\":\"CH-$T\",\"name\":\"Prod revenda $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$RS\",\"list_price_minor\":5000}" >/dev/null
act sales save_product "{\"id\":\"$P2\",\"code\":\"CM-$T\",\"name\":\"Prod feito $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$MK\",\"list_price_minor\":12000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$AC\",\"contact_id\":\"$CT\",\"opportunity_id\":\"$OPP\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":4,\"unit_price_minor\":5000}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":2,\"product_id\":\"$P2\",\"qty\":3,\"unit_price_minor\":12000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
expect "sent quote moves the deal to proposal with the quote's value" "$(qry sales pipeline | jq -r "select(.id==\"$OPP\")|.stage+\":\"+(.value_minor|tostring)")" "proposal:56000"
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
expect "accepted quote wins the deal and keeps its value" "$(qry sales pipeline | jq -r "select(.id==\"$OPP\")|.stage+\":\"+(.value_minor|tostring)")" "won:56000"
O=$(qry sales orders_list '{"limit":200}' | jq -r "select(.quote_id==\"$Q\")|.id"); N=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.number")
expect "order has a PV number" "$([[ $N =~ ^PV-[0-9]{2}-[0-9]{4}$ ]] && echo yes || echo no)" "yes"
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
expect "order installments sum to the order total" "$(qry sales order_payment "{\"order_id\":\"$O\"}" | jq -r '[.schedule[].amount_minor]|add')" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.total_minor")"

echo "== billing: the confirmed order is invoiced with its lines and due dates"
for _ in $(seq 20); do INV=$(qry billing invoices_list | jq -r "select(.sales_order_id==\"$O\")|.id"); [[ -n $INV ]] && break; sleep 1; done
expect "invoice exists for the order" "$([[ -n ${INV:-} ]] && echo yes || echo no)" "yes"
[[ -n ${INV:-} ]] || finish
expect "invoice carries the PV ref" "$(qry billing invoices_list | jq -r "select(.id==\"$INV\")|.sales_order_number")" "$N"
TOTAL=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.total_minor")
expect "invoice total equals order total" "$(qry billing invoices_list | jq -r "select(.id==\"$INV\")|.total_minor")" "$TOTAL"
expect "invoice lines sum to the total" "$(qry billing invoice_lines_list "{\"invoice_id\":\"$INV\"}" | jq -s 'map(.line_total_minor|tonumber)|add')" "$TOTAL"
expect "invoice has one line per order line" "$(qry billing invoice_lines_list "{\"invoice_id\":\"$INV\"}" | wc -l)" "2"
expect "installments sum to the total" "$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -s 'map(.amount_minor|tonumber)|add')" "$TOTAL"
expect "every installment has a due date" "$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -s '[.[]|select(.due_date==null)]|length')" "0"

echo "== sales: confirmation asks Inventory to reserve the order lines"
L1=$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==1)|.id'); L2=$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==2)|.id')
PL=$(qry sales order_availability "{\"order_id\":\"$O\"}" | jq -sc '[.[]|select(.item_id and (.qty_required|tonumber)>0)|{sales_order_line_id:.order_line_id,order_number,item_id,qty:(.qty_required|tonumber)}]')
expect "availability rows carry the order number" "$(jq -r 'map(.order_number)|unique|join(",")' <<<"$PL")" "$N"
active_reserved() { qry inventory item_reservations "{\"item_id\":\"$RS\"}" | jq -s '[.[]|select(.status=="active")]|map(.qty|tonumber)|add // 0'; }
for _ in $(seq 40); do [[ $(active_reserved) == 4 ]] && break; sleep 0.5; done
expect "confirmation reserves the resale item for the order" "$(active_reserved)" "4"
expect "fully reserved line records when it completed" "$(qry sales order_overview "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==1)|(.reserved|tostring)')" "true"
# Asking again replaces the reservation of the revision instead of stacking a second one.
BEFORE=$(qry inventory item_reservations "{\"item_id\":\"$RS\"}" | wc -l)
act sales reserve_order "{\"order_id\":\"$O\"}" >/dev/null
for _ in $(seq 40); do AFTER=$(qry inventory item_reservations "{\"item_id\":\"$RS\"}" | wc -l); [[ $AFTER -gt $BEFORE ]] && break; sleep 0.5; done
expect "the second request replaced the reservation" "$((AFTER > BEFORE))" "1"
expect "a second reservation request does not duplicate the reservation" "$(active_reserved)" "4"

echo "== production: work orders requested by Sales for the made line"
act sales create_work_orders "{\"order_id\":\"$O\"}" >/dev/null
for _ in $(seq 40); do WO=$(qry production work_orders_list | jq -r "select(.sales_order_ref==\"$N\")|.sales_order_line_id"); [[ -n $WO ]] && break; sleep 0.5; done
expect "work order carries the order ref" "$WO" "$L2"
expect "sales sees the work order" "$(qry sales production_work_orders | jq -r "select(.order_number==\"$N\")|.customer")" "Cadeia $T"
expect "a second work-order request has nothing to create" "$(fails sales create_work_orders "{\"order_id\":\"$O\"}")" "rejected"

echo "== shipping: shipment with a line for the resale item"
SH=$(uuid)
act shipping create_shipment "{\"title\":\"Remessa $N\",\"sales_order_ref\":\"$N\",\"customer\":\"Cadeia $T\",\"client_ref\":\"$SH\",\"destination_city\":\"Curitiba\",\"destination_uf\":\"PR\"}" >/dev/null
SHID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N\")|.id")
LINE=$(act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$SHID\",\"sales_order_line_id\":\"$L1\",\"qty\":4,\"amount_minor\":20000}")
expect "shipment line links the shipment and the order line" "$(jq -r '.shipment_id+":"+.sales_order_line_id' <<<"$LINE")" "$SHID:$L1"

echo "== shipping -> sales: dispatch and delivery update the order, delivery takes stock"
# A second shipment for the made line; together the two cover the whole order.
SHL2=$(uuid)
act shipping create_shipment "{\"title\":\"Remessa $N B\",\"sales_order_ref\":\"$N\",\"customer\":\"Cadeia $T\",\"client_ref\":\"$SHL2\"}" >/dev/null
SHB=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N\" and .title==\"Remessa $N B\")|.id")
act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$SHB\",\"sales_order_line_id\":\"$L2\",\"qty\":3}" >/dev/null
order_status() { qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.status"; }
stock_pair() { qry inventory stock_list "{\"q\":\"CH-$T\"}" | jq -r '"\(.on_hand|tonumber|floor)/\(.reserved|tonumber|floor)"'; }
pair_of() { qry inventory stock_list "{\"q\":\"$1\"}" | jq -r '"\(.on_hand|tonumber|floor)/\(.reserved|tonumber|floor)"'; }
act shipping dispatch_shipment "{\"id\":\"$SHID\"}" >/dev/null
for _ in $(seq 20); do [[ $(order_status) == in_fulfillment ]] && break; sleep 1; done
expect "partial dispatch moves the order to in_fulfillment" "$(order_status)" "in_fulfillment"
act shipping dispatch_shipment "{\"id\":\"$SHB\"}" >/dev/null
for _ in $(seq 20); do [[ $(order_status) == shipped ]] && break; sleep 1; done
expect "dispatch covering every line moves the order to shipped" "$(order_status)" "shipped"
act shipping move_shipment "{\"id\":\"$SHID\",\"stage\":\"entregue\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==1)|.delivered_qty|tonumber|floor') == 4 ]] && break; sleep 1; done
expect "delivered shipment records the line" "$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==1)|.delivered_qty|tonumber|floor')" "4"
for _ in $(seq 20); do [[ $(stock_pair) == "6/0" ]] && break; sleep 1; done
expect "delivery issues the reserved stock once" "$(stock_pair)" "6/0"
expect "delivery consumes the reservation" "$(qry inventory item_reservations "{\"item_id\":\"$RS\"}" | jq -s '[.[]|select(.status=="consumed")]|length')" "1"
act shipping move_shipment "{\"id\":\"$SHID\",\"stage\":\"entregue\"}" >/dev/null
sleep 2
expect "repeating the delivered move does not issue stock again" "$(stock_pair)" "6/0"
act shipping move_shipment "{\"id\":\"$SHB\",\"stage\":\"entregue\"}" >/dev/null
for _ in $(seq 20); do [[ $(order_status) == delivered ]] && break; sleep 1; done
expect "delivering the rest moves the order to delivered" "$(order_status)" "delivered"

echo "== billing -> sales: paying the first installment shows on the order"
INS=$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r 'select(.seq==1)|.id'); AMT=$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r 'select(.seq==1)|.amount_minor')
act billing record_payment "{\"invoice_id\":\"$INV\",\"installment_id\":\"$INS\",\"amount_minor\":$AMT,\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales order_payment "{\"order_id\":\"$O\"}" | jq -r .paid_minor) == "$AMT" ]] && break; sleep 1; done
expect "Sales sees the installment as paid" "$(qry sales order_payment "{\"order_id\":\"$O\"}" | jq -r .paid_minor)" "$AMT"

echo "== shipping -> sales: a shipment without lines covers the whole order"
O2=$(uuid); L21=$(uuid)
act sales save_order "{\"id\":\"$O2\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L21\",\"order_id\":\"$O2\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":5,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O2\"}" >/dev/null
N2=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O2\")|.number")
for _ in $(seq 40); do [[ $(active_reserved) == 5 ]] && break; sleep 0.5; done
expect "the second order reserves its line" "$(active_reserved)" "5"
SH2=$(uuid)
act shipping create_shipment "{\"title\":\"Sem linhas $N2\",\"sales_order_ref\":\"$N2\",\"client_ref\":\"$SH2\"}" >/dev/null
SH2ID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N2\")|.id")
act shipping dispatch_shipment "{\"id\":\"$SH2ID\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O2\")|.status") == shipped ]] && break; sleep 1; done
expect "a shipment without lines covers the whole order" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O2\")|.status")" "shipped"
act shipping move_shipment "{\"id\":\"$SH2ID\",\"stage\":\"entregue\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O2\")|.status") == delivered ]] && break; sleep 1; done
expect "delivering it moves the order to delivered" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O2\")|.status")" "delivered"
for _ in $(seq 20); do [[ $(stock_pair) == "1/0" ]] && break; sleep 1; done
expect "its delivery issues the whole line from stock" "$(stock_pair)" "1/0"

echo "== sales: a manual delivery also issues stock"
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$RS\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
O3=$(uuid); L31=$(uuid)
act sales save_order "{\"id\":\"$O3\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L31\",\"order_id\":\"$O3\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O3\"}" >/dev/null
for _ in $(seq 40); do [[ $(active_reserved) == 2 ]] && break; sleep 0.5; done
expect "the manual-delivery order reserves its line" "$(active_reserved)" "2"
act sales record_delivery "{\"order_line_id\":\"$L31\",\"qty\":2,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O3\")|.status") == delivered ]] && break; sleep 1; done
expect "manual delivery closes its order" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O3\")|.status")" "delivered"
for _ in $(seq 20); do [[ $(stock_pair) == "9/0" ]] && break; sleep 1; done
expect "manual delivery issues the reserved stock" "$(stock_pair)" "9/0"

echo "== shipping: tracking delivered writes back and issues stock"
O4=$(uuid); L41=$(uuid)
act sales save_order "{\"id\":\"$O4\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L41\",\"order_id\":\"$O4\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":3,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O4\"}" >/dev/null
N4=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O4\")|.number")
for _ in $(seq 40); do [[ $(active_reserved) == 3 ]] && break; sleep 0.5; done
expect "the tracked order reserves its line" "$(active_reserved)" "3"
CARRIER=$(qry shipping carriers_list | jq -r 'select(.name=="Frota própria")|.id' | head -1)
# A fresh install has no carriers: create the own fleet the way a first user would.
[[ -n $CARRIER ]] || { CARRIER=$(uuid); act shipping save_carrier "{\"id\":\"$CARRIER\",\"name\":\"Frota própria\",\"mode\":\"own_fleet\"}" >/dev/null; }
SH3=$(uuid)
act shipping create_shipment "{\"title\":\"Rastreio $N4\",\"sales_order_ref\":\"$N4\",\"carrier_id\":\"$CARRIER\",\"client_ref\":\"$SH3\"}" >/dev/null
SH3ID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N4\")|.id")
act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$SH3ID\",\"sales_order_line_id\":\"$L41\",\"qty\":3}" >/dev/null
act shipping report_tracking_v1 "{\"shipment_id\":\"$SH3ID\",\"source\":\"own_fleet\",\"status\":\"delivered\",\"external_id\":\"trk-$T\",\"occurred_at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O4\")|.status") == delivered ]] && break; sleep 1; done
expect "tracking delivered closes the order" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O4\")|.status")" "delivered"
for _ in $(seq 20); do [[ $(stock_pair) == "6/0" ]] && break; sleep 1; done
expect "tracking delivered issues the line from stock" "$(stock_pair)" "6/0"

echo "== sales: shrinking or cancelling a confirmed line adjusts its reservation"
O6=$(uuid); L61=$(uuid)
line6() { act sales save_order_line "{\"id\":\"$L61\",\"order_id\":\"$O6\",\"line_no\":1,\"product_id\":\"$P1\",\"unit_price_minor\":5000,$1}" >/dev/null; }
act sales save_order "{\"id\":\"$O6\",\"account_id\":\"$AC\"}" >/dev/null
line6 '"qty":5'
act sales confirm_order "{\"order_id\":\"$O6\"}" >/dev/null
for _ in $(seq 40); do [[ $(stock_pair) == "6/5" ]] && break; sleep 0.5; done
expect "the order reserves its line" "$(stock_pair)" "6/5"
line6 '"qty":3'
for _ in $(seq 40); do [[ $(stock_pair) == "6/3" ]] && break; sleep 0.5; done
expect "shrinking the line keeps only the smaller quantity reserved" "$(stock_pair):$(active_reserved)" "6/3:3"
line6 '"qty":3,"cancelled":true'
for _ in $(seq 40); do [[ $(stock_pair) == "6/0" ]] && break; sleep 0.5; done
expect "cancelling the line releases its reservation" "$(stock_pair):$(active_reserved)" "6/0:0"

echo "== sales: raising qty on a fully reserved line re-reserves inventory"
O7=$(uuid); L71=$(uuid)
act sales save_order "{\"id\":\"$O7\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L71\",\"order_id\":\"$O7\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":3,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O7\"}" >/dev/null
for _ in $(seq 40); do [[ $(active_reserved) == 3 ]] && break; sleep 0.5; done
expect "line fully reserved before qty increase" "$(qry sales order_overview "{\"order_id\":\"$O7\"}" | jq -r 'select(.line_no==1)|(.reserved|tostring)')" "true"
act sales save_order_line "{\"id\":\"$L71\",\"order_id\":\"$O7\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":6,\"unit_price_minor\":5000}" >/dev/null
for _ in $(seq 40); do
  st=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O7\")|.reservation_state")
  [[ $st == full && $(active_reserved) == 6 ]] && break
  sleep 0.5
done
expect "raising qty increases active reservation" "$(active_reserved)" "6"
expect "order reservation_state is full after qty increase" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O7\")|.reservation_state")" "full"
act sales save_order_line "{\"id\":\"$L71\",\"order_id\":\"$O7\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":6,\"unit_price_minor\":5000}" >/dev/null
sleep 3
expect "second identical save does not duplicate reservation qty" "$(active_reserved)" "6"
SKR="CHR-$T"
act inventory save_item "{\"sku\":\"$SKR\",\"name\":\"Short $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
RS2=$(qry inventory stock_list "{\"q\":\"$SKR\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$RS2\",\"to_location_id\":\"$LOC\",\"qty\":2,\"client_ref\":\"$(uuid)\"}" >/dev/null
PR2=$(uuid)
act sales save_product "{\"id\":\"$PR2\",\"code\":\"$SKR\",\"name\":\"Short prod $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$RS2\",\"list_price_minor\":5000}" >/dev/null
O8=$(uuid); L81=$(uuid)
act sales save_order "{\"id\":\"$O8\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L81\",\"order_id\":\"$O8\",\"line_no\":1,\"product_id\":\"$PR2\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O8\"}" >/dev/null
short_reserved() { qry inventory item_reservations "{\"item_id\":\"$RS2\"}" | jq -s '[.[]|select(.status=="active")]|map(.qty|tonumber)|add // 0'; }
for _ in $(seq 40); do [[ $(short_reserved) == 2 ]] && break; sleep 0.5; done
act sales save_order_line "{\"id\":\"$L81\",\"order_id\":\"$O8\",\"line_no\":1,\"product_id\":\"$PR2\",\"qty\":5,\"unit_price_minor\":5000}" >/dev/null
for _ in $(seq 40); do
  st=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O8\")|.reservation_state")
  [[ $st == partial ]] && break
  sleep 0.5
done
expect "short stock leaves partial reservation_state" "$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O8\")|.reservation_state")" "partial"
expect "reserved qty capped at on-hand stock" "$(short_reserved)" "2"
act sales cancel_order "{\"order_id\":\"$O7\"}" >/dev/null
act sales cancel_order "{\"order_id\":\"$O8\"}" >/dev/null
for _ in $(seq 40); do [[ $(active_reserved) == 0 ]] && break; sleep 0.5; done

echo "== sales: cancelling an order releases its reservation"
O5=$(uuid); L51=$(uuid)
act sales save_order "{\"id\":\"$O5\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L51\",\"order_id\":\"$O5\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":1,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O5\"}" >/dev/null
for _ in $(seq 40); do [[ $(active_reserved) == 1 ]] && break; sleep 0.5; done
expect "the cancelled order reserved before cancelling" "$(active_reserved)" "1"
act sales cancel_order "{\"order_id\":\"$O5\"}" >/dev/null
for _ in $(seq 40); do [[ $(active_reserved) == 0 ]] && break; sleep 0.5; done
expect "cancelling releases the reservation" "$(active_reserved)" "0"

echo "== sales: a make line with a BOM consumes the materials of the units delivered"
CP_SKU="CP-$T"; FG_SKU="FG-$T"
act inventory save_item "{\"sku\":\"$CP_SKU\",\"name\":\"Componente $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
CP=$(qry inventory stock_list "{\"q\":\"$CP_SKU\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$CP\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory save_item "{\"sku\":\"$FG_SKU\",\"name\":\"Acabado $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
FG=$(qry inventory stock_list "{\"q\":\"$FG_SKU\"}" | jq -r .id)
P6=$(uuid); O6=$(uuid); L61=$(uuid)
act sales save_product "{\"id\":\"$P6\",\"code\":\"$FG_SKU\",\"name\":\"Produto montado $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$FG\",\"list_price_minor\":9000}" >/dev/null
act sales save_bom_line "{\"id\":\"$(uuid)\",\"product_id\":\"$P6\",\"component_item_id\":\"$CP\",\"qty_per\":1,\"uom\":\"un\",\"revision\":1}" >/dev/null
act sales save_order "{\"id\":\"$O6\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L61\",\"order_id\":\"$O6\",\"line_no\":1,\"product_id\":\"$P6\",\"qty\":4,\"unit_price_minor\":9000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O6\"}" >/dev/null
cp_reserved() { qry inventory item_reservations "{\"item_id\":\"$CP\"}" | jq -s '[.[]|select(.status=="active")]|map(.qty|tonumber)|add // 0'; }
for _ in $(seq 40); do [[ $(cp_reserved) == 4 ]] && break; sleep 0.5; done
expect "the make line reserves its component" "$(cp_reserved)" "4"
expect "the component stock is reserved" "$(pair_of "$CP_SKU")" "10/4"
act sales record_delivery "{\"order_line_id\":\"$L61\",\"qty\":2,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(pair_of "$CP_SKU") == "8/2" ]] && break; sleep 1; done
expect "a partial delivery reserves only the materials still to leave" "$(cp_reserved)" "2"
expect "a partial delivery consumes the materials of the shipped units" "$(pair_of "$CP_SKU")" "8/2"
act sales record_delivery "{\"order_line_id\":\"$L61\",\"qty\":2,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(cp_reserved) == 0 ]] && break; sleep 1; done
expect "the full delivery releases the leftover component reservations" "$(cp_reserved)" "0"
expect "the reserved balance returns to zero" "$(pair_of "$CP_SKU")" "6/0"
expect "the component on_hand drops by every delivered unit" "$(qry inventory stock_list "{\"q\":\"$CP_SKU\"}" | jq -r '.on_hand|tonumber|floor')" "6"

echo "== sales: raising a make line recomputes its material from the BOM"
P9=$(uuid); O9=$(uuid); L91=$(uuid)
act inventory save_item "{\"sku\":\"FR-$T\",\"name\":\"Fracionado $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
FR=$(qry inventory stock_list "{\"q\":\"FR-$T\"}" | jq -r .id)
act sales save_product "{\"id\":\"$P9\",\"code\":\"FR-$T\",\"name\":\"Fracionado $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$FR\",\"list_price_minor\":9000}" >/dev/null
act sales save_bom_line "{\"id\":\"$(uuid)\",\"product_id\":\"$P9\",\"component_item_id\":\"$CP\",\"qty_per\":0.001,\"scrap_pct\":5,\"uom\":\"un\",\"revision\":1}" >/dev/null
act sales save_order "{\"id\":\"$O9\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$L91\",\"order_id\":\"$O9\",\"line_no\":1,\"product_id\":\"$P9\",\"qty\":1,\"unit_price_minor\":9000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$O9\"}" >/dev/null
for _ in $(seq 40); do [[ $(cp_reserved) != 0 ]] && break; sleep 0.5; done
act sales save_order_line "{\"id\":\"$L91\",\"order_id\":\"$O9\",\"line_no\":1,\"product_id\":\"$P9\",\"qty\":1000,\"unit_price_minor\":9000}" >/dev/null
for _ in $(seq 40); do [[ $(cp_reserved) == 1.05 ]] && break; sleep 0.5; done
expect "the rounded need of one unit does not carry over to a thousand" "$(cp_reserved)" "1.05"
act sales cancel_order "{\"order_id\":\"$O9\"}" >/dev/null
for _ in $(seq 40); do [[ $(cp_reserved) == 0 ]] && break; sleep 0.5; done

if [[ -n ${FLUTICS_PSQL:-} ]]; then
  echo "== sales: a short component leaves the uncovered units unissued"
  SC_SKU="SC-$T"; SFG_SKU="SFG-$T"
  act inventory save_item "{\"sku\":\"$SC_SKU\",\"name\":\"Componente curto $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
  SC=$(qry inventory stock_list "{\"q\":\"$SC_SKU\"}" | jq -r .id)
  act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$SC\",\"to_location_id\":\"$LOC\",\"qty\":1,\"client_ref\":\"$(uuid)\"}" >/dev/null
  act inventory save_item "{\"sku\":\"$SFG_SKU\",\"name\":\"Acabado curto $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
  SFG=$(qry inventory stock_list "{\"q\":\"$SFG_SKU\"}" | jq -r .id)
  SP=$(uuid); SO=$(uuid); SL=$(uuid)
  act sales save_product "{\"id\":\"$SP\",\"code\":\"$SFG_SKU\",\"name\":\"Produto curto $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$SFG\",\"list_price_minor\":9000}" >/dev/null
  act sales save_bom_line "{\"id\":\"$(uuid)\",\"product_id\":\"$SP\",\"component_item_id\":\"$SC\",\"qty_per\":1,\"uom\":\"un\",\"revision\":1}" >/dev/null
  act sales save_order "{\"id\":\"$SO\",\"account_id\":\"$AC\"}" >/dev/null
  act sales save_order_line "{\"id\":\"$SL\",\"order_id\":\"$SO\",\"line_no\":1,\"product_id\":\"$SP\",\"qty\":3,\"unit_price_minor\":9000}" >/dev/null
  act sales confirm_order "{\"order_id\":\"$SO\"}" >/dev/null
  act sales record_delivery "{\"order_line_id\":\"$SL\",\"qty\":3,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
  for _ in $(seq 20); do [[ $(pair_of "$SC_SKU") == "0/0" ]] && break; sleep 1; done
  INV_SCHEMA=$($FLUTICS_PSQL -Atc "select schema_name from flutics.apps where slug='inventory'")
  expect "the short component is exhausted" "$(pair_of "$SC_SKU")" "0/0"
  expect "only the material-covered unit counts as issued" "$($FLUTICS_PSQL -Atc "select coalesce(issued_qty, 0)::int from $INV_SCHEMA.line_progress where sales_order_line_id = '$SL'")" "1"
fi

echo "== sales: an assembled-then-delivered line does not consume its materials twice"
ACP_SKU="ACP-$T"; AFG_SKU="AFG-$T"
act inventory save_item "{\"sku\":\"$ACP_SKU\",\"name\":\"Componente montado $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ACP=$(qry inventory stock_list "{\"q\":\"$ACP_SKU\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$ACP\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory save_item "{\"sku\":\"$AFG_SKU\",\"name\":\"Acabado montado $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
AFG=$(qry inventory stock_list "{\"q\":\"$AFG_SKU\"}" | jq -r .id)
AP=$(uuid); AO=$(uuid); AL=$(uuid)
act sales save_product "{\"id\":\"$AP\",\"code\":\"$AFG_SKU\",\"name\":\"Produto montado $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$AFG\",\"list_price_minor\":9000}" >/dev/null
act sales save_bom_line "{\"id\":\"$(uuid)\",\"product_id\":\"$AP\",\"component_item_id\":\"$ACP\",\"qty_per\":1,\"uom\":\"un\",\"revision\":1}" >/dev/null
act sales save_order "{\"id\":\"$AO\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$AL\",\"order_id\":\"$AO\",\"line_no\":1,\"product_id\":\"$AP\",\"qty\":2,\"unit_price_minor\":9000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$AO\"}" >/dev/null
for _ in $(seq 40); do [[ $(pair_of "$ACP_SKU") == "10/2" ]] && break; sleep 0.5; done
act inventory post_movement "{\"kind\":\"assembly_consume\",\"item_id\":\"$ACP\",\"from_location_id\":\"$LOC\",\"qty\":2,\"sales_order_line_id\":\"$AL\",\"client_ref\":\"$(uuid)\"}" >/dev/null
act inventory post_movement "{\"kind\":\"assembly_output\",\"item_id\":\"$AFG\",\"to_location_id\":\"$LOC\",\"qty\":2,\"sales_order_line_id\":\"$AL\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "assembly already consumed the components" "$(pair_of "$ACP_SKU")" "8/0"
act sales record_delivery "{\"order_line_id\":\"$AL\",\"qty\":2,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry inventory stock_list "{\"q\":\"$AFG_SKU\"}" | jq -r '.on_hand|tonumber|floor') == 0 ]] && break; sleep 1; done
expect "the delivery ships the assembled finished good" "$(qry inventory stock_list "{\"q\":\"$AFG_SKU\"}" | jq -r '"\(.on_hand|tonumber|floor)/\(.reserved|tonumber|floor)"')" "0/0"
expect "the delivery does not deduct the components again" "$(pair_of "$ACP_SKU")" "8/0"

echo "== sales: the delivery event and a manual issue do not issue the same units twice"
reserved_of() { qry inventory item_reservations "{\"item_id\":\"$1\"}" | jq -s '[.[]|select(.status=="active")]|map(.qty|tonumber)|add // 0'; }
D1_SKU="D1-$T"
act inventory save_item "{\"sku\":\"$D1_SKU\",\"name\":\"Item evento $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
D1=$(qry inventory stock_list "{\"q\":\"$D1_SKU\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$D1\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
D1P=$(uuid); D1O=$(uuid); D1L=$(uuid)
act sales save_product "{\"id\":\"$D1P\",\"code\":\"$D1_SKU\",\"name\":\"Produto evento $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$D1\",\"list_price_minor\":5000}" >/dev/null
act sales save_order "{\"id\":\"$D1O\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$D1L\",\"order_id\":\"$D1O\",\"line_no\":1,\"product_id\":\"$D1P\",\"qty\":3,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$D1O\"}" >/dev/null
for _ in $(seq 40); do [[ $(reserved_of "$D1") == 3 ]] && break; sleep 0.5; done
act sales record_delivery "{\"order_line_id\":\"$D1L\",\"qty\":3,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(pair_of "$D1_SKU") == "7/0" ]] && break; sleep 1; done
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$D1O\",\"revision\":0,\"source_key\":\"stale-dlv-$T\",\"payload\":[{\"sales_order_line_id\":\"$D1L\",\"item_id\":\"$D1\",\"qty\":3}]}" >/dev/null
sleep 2
expect "a stale manual issue after the event leaves stock alone" "$(pair_of "$D1_SKU")" "7/0"

echo "== sales: a manual issue before the delivery event issues only once"
D2_SKU="D2-$T"
act inventory save_item "{\"sku\":\"$D2_SKU\",\"name\":\"Item manual $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
D2=$(qry inventory stock_list "{\"q\":\"$D2_SKU\"}" | jq -r .id)
act inventory post_movement "{\"kind\":\"receipt\",\"item_id\":\"$D2\",\"to_location_id\":\"$LOC\",\"qty\":10,\"client_ref\":\"$(uuid)\"}" >/dev/null
D2P=$(uuid); D2O=$(uuid); D2L=$(uuid)
act sales save_product "{\"id\":\"$D2P\",\"code\":\"$D2_SKU\",\"name\":\"Produto manual $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$D2\",\"list_price_minor\":5000}" >/dev/null
act sales save_order "{\"id\":\"$D2O\",\"account_id\":\"$AC\"}" >/dev/null
act sales save_order_line "{\"id\":\"$D2L\",\"order_id\":\"$D2O\",\"line_no\":1,\"product_id\":\"$D2P\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales confirm_order "{\"order_id\":\"$D2O\"}" >/dev/null
for _ in $(seq 40); do [[ $(reserved_of "$D2") == 2 ]] && break; sleep 0.5; done
act inventory issue_for_delivery_v1 "{\"sales_order_id\":\"$D2O\",\"revision\":0,\"source_key\":\"early-dlv-$T\",\"payload\":[{\"sales_order_line_id\":\"$D2L\",\"item_id\":\"$D2\",\"qty\":2}]}" >/dev/null
expect "the manual issue takes the stock once" "$(pair_of "$D2_SKU")" "8/0"
act sales record_delivery "{\"order_line_id\":\"$D2L\",\"qty\":2,\"delivered_on\":\"$(date +%F)\",\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$D2O\")|.status") == delivered ]] && break; sleep 1; done
expect "the delivery event does not issue the same units again" "$(pair_of "$D2_SKU")" "8/0"

echo "== Command Center sees the order"
expect "pipeline row for the order" "$(qry command-center order_pipeline | jq -r "select(.number==\"$N\")|.number")" "$N"
finish
