#!/usr/bin/env bash
# Behavior: one customer order created from scratch walks through every app and each record links to the next.
# supplier+item -> contact -> company -> opportunity -> quote -> order -> installments -> invoice -> reservation
# -> work order -> shipment with lines -> payment -> Command Center. Needs all apps published; skips otherwise.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
for app in inventory sales billing production shipping command-center; do
  grep -qw "$app" <<<"$APPS" || { echo "skip: $app not installed"; exit 0; }
done
# Event glue (order confirmed -> invoice, payment -> order) is async, so those steps poll for up to 20 s.

echo "== inventory: new supplier and item, linked and stocked"
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | head -1)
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

echo "== inventory: reservation for the order lines"
L1=$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==1)|.id'); L2=$(qry sales order_lines "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==2)|.id')
PL=$(qry sales order_availability "{\"order_id\":\"$O\"}" | jq -sc '[.[]|select(.item_id and (.qty_required|tonumber)>0)|{sales_order_line_id:.order_line_id,order_number,item_id,qty:(.qty_required|tonumber)}]')
expect "availability rows carry the order number" "$(jq -r 'map(.order_number)|unique|join(",")' <<<"$PL")" "$N"
act inventory release_order_v1 "{\"sales_order_id\":\"$O\",\"revision\":1,\"source_key\":\"rel:$O:1\"}" >/dev/null
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$O\",\"revision\":1,\"source_key\":\"res:$O:1\",\"payload\":$PL}" >/dev/null
expect "resale item is reserved for the order" "$(qry inventory item_reservations "{\"item_id\":\"$RS\"}" | jq -s 'map(.qty|tonumber)|add')" "4"
expect "fully reserved line records when it completed" "$(qry sales order_overview "{\"order_id\":\"$O\"}" | jq -r 'select(.line_no==1)|(.reserved|tostring)')" "true"

echo "== production: work order for the made line shows up in both apps"
act production create_for_line_v1 "{\"title\":\"OP $N\",\"product\":\"Prod feito $T\",\"qty\":3,\"sales_order_ref\":\"$N\",\"sales_order_id\":\"$O\",\"sales_order_line_id\":\"$L2\",\"customer\":\"Cadeia $T\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "work order carries the order ref" "$(qry production work_orders_list | jq -r "select(.sales_order_ref==\"$N\")|.sales_order_line_id")" "$L2"
expect "sales sees the work order" "$(qry sales production_work_orders | jq -r "select(.order_number==\"$N\")|.customer")" "Cadeia $T"

echo "== shipping: shipment with a line for the resale item"
SH=$(uuid)
act shipping create_shipment "{\"title\":\"Remessa $N\",\"sales_order_ref\":\"$N\",\"customer\":\"Cadeia $T\",\"client_ref\":\"$SH\",\"destination_city\":\"Curitiba\",\"destination_uf\":\"PR\"}" >/dev/null
SHID=$(qry shipping shipments_list | jq -r "select(.sales_order_ref==\"$N\")|.id")
LINE=$(act shipping save_shipment_line "{\"id\":\"$(uuid)\",\"shipment_id\":\"$SHID\",\"sales_order_line_id\":\"$L1\",\"qty\":4,\"amount_minor\":20000}")
expect "shipment line links the shipment and the order line" "$(jq -r '.shipment_id+":"+.sales_order_line_id' <<<"$LINE")" "$SHID:$L1"

echo "== billing -> sales: paying the first installment shows on the order"
INS=$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r 'select(.seq==1)|.id'); AMT=$(qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r 'select(.seq==1)|.amount_minor')
act billing record_payment "{\"invoice_id\":\"$INV\",\"installment_id\":\"$INS\",\"amount_minor\":$AMT,\"client_ref\":\"$(uuid)\"}" >/dev/null
for _ in $(seq 20); do [[ $(qry sales order_payment "{\"order_id\":\"$O\"}" | jq -r .paid_minor) == "$AMT" ]] && break; sleep 1; done
expect "Sales sees the installment as paid" "$(qry sales order_payment "{\"order_id\":\"$O\"}" | jq -r .paid_minor)" "$AMT"

echo "== Command Center sees the order"
expect "pipeline row for the order" "$(qry command-center order_pipeline | jq -r "select(.number==\"$N\")|.number")" "$N"
finish
