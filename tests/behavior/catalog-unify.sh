#!/usr/bin/env bash
# Behavior: Sales products are the price sheet over Inventory items: one product per item, the item owns
# SKU/name/unit, sync_catalog links legacy rows, and Billing/Production see the item's SKU and name.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
pfield() { qry sales product_detail "{\"product_id\":\"$1\"}" | jq -r "$2"; }

# 1. A new product needs an Inventory item (given or matched by SKU).
expect "a new product without an item is rejected" "$(fails sales save_product "{\"id\":\"$(uuid)\",\"code\":\"NOITEM-$T\",\"name\":\"Sem item $T\",\"list_price_minor\":100}")" "rejected"

# 2. A product by SKU takes the item's SKU, name and unit (the code here matches only in case).
SKU="CAT-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item Catálogo $T\",\"kind\":\"finished_good\",\"uom\":\"cx\"}" >/dev/null
ITEM=$(qry inventory stock_list "{\"limit\":200}" | jq -r "select(.sku==\"$SKU\")|.id" | head -1)
P1=$(uuid)
act sales save_product "{\"id\":\"$P1\",\"code\":\"cat-$T\",\"name\":\"Nome digitado $T\",\"make_policy\":\"buy\",\"list_price_minor\":1000}" >/dev/null
expect "the SKU, name and unit mirror the item" "$(pfield "$P1" '[.code,.name,.uom,.inventory_item_id]|join("|")')" "$SKU|Item Catálogo $T|cx|$ITEM"

# 3. One product per item.
expect "a second product on the same item is rejected" "$(fails sales save_product "{\"id\":\"$(uuid)\",\"code\":\"OTHER-$T\",\"name\":\"Outro $T\",\"inventory_item_id\":\"$ITEM\",\"list_price_minor\":100}")" "rejected"

# 4. Renaming the item and running sync refreshes the product mirror.
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item Catálogo Renomeado $T\"}" >/dev/null
act sales sync_catalog '{}' >/dev/null
expect "sync refreshes the product from the item" "$(pfield "$P1" '.name')" "Item Catálogo Renomeado $T"
expect "the demo make product is linked and ships from its BOM" "$(qry sales products_list '{"q":"PD-AUR-40"}' | jq -r '"\(.inventory_item_id!=null),\(.stocked)"')" "true,false"

# 5. A made-to-order line without BOM ships the finished item: the invoice carries its SKU and the work order its name.
MK_SKU="MADE-$T"
act inventory save_item "{\"sku\":\"$MK_SKU\",\"name\":\"Item Produzido $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
MKI=$(qry inventory stock_list "{\"limit\":200}" | jq -r "select(.sku==\"$MK_SKU\")|.id" | head -1)
P3=$(uuid)
act sales save_product "{\"id\":\"$P3\",\"code\":\"$MK_SKU\",\"name\":\"Nome qualquer $T\",\"make_policy\":\"make\",\"inventory_item_id\":\"$MKI\",\"list_price_minor\":5000}" >/dev/null
ACC=$(uuid); Q=$(uuid); TERM=$(uuid)
act sales save_payment_term "{\"id\":\"$TERM\",\"name\":\"À vista $T\",\"installments\":[{\"bp\":10000,\"days\":0,\"from\":\"confirm\"}]}" >/dev/null
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Catálogo $T\",\"payment_term_id\":\"$TERM\"}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$P3\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
O=$(qry sales orders_list '{"limit":200}' | jq -r "select(.quote_id==\"$Q\")|.id")
N=$(qry sales orders_list '{"limit":200}' | jq -r "select(.id==\"$O\")|.number")
act sales confirm_order "{\"order_id\":\"$O\"}" >/dev/null
for _ in $(seq 20); do INV=$(qry billing invoices_list | jq -r "select(.sales_order_id==\"$O\")|.id"); [[ -n $INV ]] && break; sleep 1; done
expect "the invoice line carries the Inventory SKU" "$(qry billing invoice_lines_list "{\"invoice_id\":\"$INV\"}" | jq -r .product_code)" "$MK_SKU"
ML=$(qry sales make_lines_without_work_order | jq -c "select(.order_id==\"$O\")")
L=$(jq -r .line_id <<<"$ML"); PN=$(jq -r .product_name <<<"$ML")
expect "the make line shows the item name" "$PN" "Item Produzido $T"
act production create_for_line_v1 "{\"title\":\"OP $N\",\"product\":\"$PN\",\"qty\":2,\"sales_order_ref\":\"$N\",\"sales_order_id\":\"$O\",\"sales_order_line_id\":\"$L\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "the work order product is the item name" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.sales_order_ref==\"$N\")|.product")" "Item Produzido $T"

# 6. Legacy rows written before items were linked: sync links the SKU match, keeps prices and lines, and asks
#    Inventory for the item of a product with no matching SKU (the next sync links it).
if [[ -n ${FLUTICS_PSQL:-} ]]; then
  SCHEMA=$($FLUTICS_PSQL -Atc "select schema_name from flutics.apps where slug='sales'")
  LEG_SKU="LEG-$T"; LEG2_SKU="SEM-$T"
  act inventory save_item "{\"sku\":\"$LEG_SKU\",\"name\":\"Item Legado $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
  LEG_ITEM=$(qry inventory stock_list "{\"limit\":200}" | jq -r "select(.sku==\"$LEG_SKU\")|.id" | head -1)
  LEG1=$(uuid); LEG2=$(uuid)
  $FLUTICS_PSQL -qc "insert into $SCHEMA.products (id, code, name, make_policy, list_price_minor, status, bom_revision) values
    ('$LEG1', '$LEG_SKU', 'Nome antigo $T', 'make', 12345, 'active', 1),
    ('$LEG2', '$LEG2_SKU', 'Produto sem item $T', 'make', 6789, 'active', 1)" >/dev/null
  PL=$(uuid); Q2=$(uuid)
  act sales save_price_list "{\"id\":\"$PL\",\"name\":\"Tabela Legado $T\"}" >/dev/null
  act sales save_price_list_item "{\"id\":\"$(uuid)\",\"price_list_id\":\"$PL\",\"product_id\":\"$LEG1\",\"unit_price_minor\":11111}" >/dev/null
  act sales save_quote "{\"id\":\"$Q2\",\"account_id\":\"$ACC\"}" >/dev/null
  act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q2\",\"line_no\":1,\"product_id\":\"$LEG1\",\"qty\":2,\"unit_price_minor\":12345}" >/dev/null
  act sales save_product "{\"id\":\"$LEG2\",\"code\":\"$LEG2_SKU\",\"name\":\"Produto sem item $T\",\"list_price_minor\":7777}" >/dev/null
  expect "a legacy unlinked row can still be edited" "$(pfield "$LEG2" '.list_price_minor')" "7777"
  act sales sync_catalog '{}' >/dev/null
  expect "a legacy product links to the item with the same SKU" "$(pfield "$LEG1" '.inventory_item_id')" "$LEG_ITEM"
  expect "the legacy product takes the item name" "$(pfield "$LEG1" '.name')" "Item Legado $T"
  expect "the legacy price list entry survives" "$(qry sales price_list_items "{\"price_list_id\":\"$PL\"}" | jq -r "select(.product_id==\"$LEG1\")|.unit_price_minor")" "11111"
  expect "the legacy quote line and its price survive" "$(qry sales quote_lines_list "{\"quote_id\":\"$Q2\"}" | jq -r "select(.product_id==\"$LEG1\")|.unit_price_minor")" "12345"
  for _ in $(seq 40); do
    act sales sync_catalog '{}' >/dev/null
    LEG2_ITEM=$(pfield "$LEG2" '.inventory_item_id')
    [[ -n $LEG2_ITEM && $LEG2_ITEM != null ]] && break
    sleep 0.5
  done
  expect "the missing item is created and then linked" "$(pfield "$LEG2" '.inventory_item_id')" "$(qry inventory stock_list "{\"q\":\"$LEG2_SKU\"}" | jq -r .id)"
  expect "the created item carries the product name" "$(qry inventory stock_list "{\"q\":\"$LEG2_SKU\"}" | jq -r .name)" "Produto sem item $T"
else
  echo "skip: the legacy-row step needs FLUTICS_PSQL"
fi

finish
