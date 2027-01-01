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
# Confirming creates a work order by itself: cancel it, so the line waits for one again.
for _ in $(seq 40); do
  W0=$(qry production work_orders_list '{"limit":500}' | jq -r "select(.sales_order_ref==\"$N\")|.id" | head -1)
  [[ -n $W0 ]] && break; sleep 0.5
done
act production cancel_work_order "{\"id\":\"$W0\"}" >/dev/null
for _ in $(seq 40); do ML=$(qry sales make_lines_without_work_order | jq -c "select(.order_id==\"$O\")"); [[ -n $ML ]] && break; sleep 0.5; done
L=$(jq -r .line_id <<<"$ML"); PN=$(jq -r .product_name <<<"$ML")
expect "the make line shows the item name" "$PN" "Item Produzido $T"
act production create_for_line_v1 "{\"title\":\"OP $N\",\"product\":\"$PN\",\"qty\":2,\"sales_order_ref\":\"$N\",\"sales_order_id\":\"$O\",\"sales_order_line_id\":\"$L\",\"client_ref\":\"$(uuid)\"}" >/dev/null
expect "the work order product is the item name" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.sales_order_ref==\"$N\" and .id!=\"$W0\")|.product")" "Item Produzido $T"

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

  # 7. A product that stays unlinked (two items match its SKU only in case) is asked for again on the next sync;
  #    a 50-character code within the Inventory SKU limit is asked for and then linked.
  AMB=$(uuid); AMB_CODE="Amb-$T"
  act inventory save_item "{\"sku\":\"AMB-$T\",\"name\":\"Item Ambíguo 1 $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
  act inventory save_item "{\"sku\":\"amb-$T\",\"name\":\"Item Ambíguo 2 $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
  LONG=$(uuid); LONG_CODE="LONG-$T$(printf 'X%.0s' $(seq $((50 - 5 - ${#T}))))"
  $FLUTICS_PSQL -qc "insert into $SCHEMA.products (id, code, name, make_policy, list_price_minor, status, bom_revision) values
    ('$AMB', '$AMB_CODE', 'Produto ambíguo $T', 'make', 100, 'active', 1),
    ('$LONG', '$LONG_CODE', 'Produto com código longo $T', 'make', 100, 'active', 1)" >/dev/null
  evcount() { $FLUTICS_PSQL -Atc "select count(*) from flutics.app_events where type = 'sales.product_needs_item.v1' and subject = '$1'"; }
  act sales sync_catalog '{}' >/dev/null
  E1=$(evcount "$AMB")
  act sales sync_catalog '{}' >/dev/null
  E2=$(evcount "$AMB")
  expect "a still unlinked product is asked for again on the next sync" "$([[ ${E2:-0} -gt ${E1:-0} ]] && echo yes || echo no)" "yes"
  expect "the long test code is 50 characters" "${#LONG_CODE}" "50"
  expect "a 50-character code is sent to Inventory" "$([[ $(evcount "$LONG") -gt 0 ]] && echo yes || echo no)" "yes"
  for _ in $(seq 40); do
    act sales sync_catalog '{}' >/dev/null
    LONG_ITEM=$(pfield "$LONG" '.inventory_item_id')
    [[ -n $LONG_ITEM && $LONG_ITEM != null ]] && break
    sleep 0.5
  done
  expect "a 50-character product code links to its created item" "$(pfield "$LONG" '.inventory_item_id')" "$(qry inventory stock_list "{\"q\":\"$LONG_CODE\"}" | jq -r .id)"

  # 8. Another live product already owns the item's SKU as its code: same clear message, not a raw unique violation.
  DUP_SKU="DUPLIC-$T"
  act inventory save_item "{\"sku\":\"$DUP_SKU\",\"name\":\"Item Duplicado $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
  DUP_ITEM=$(qry inventory stock_list "{\"q\":\"$DUP_SKU\"}" | jq -r .id)
  $FLUTICS_PSQL -qc "insert into $SCHEMA.products (id, code, name, make_policy, list_price_minor, status, bom_revision) values
    ('$(uuid)', '$DUP_SKU', 'Legado dono do SKU $T', 'resell', 100, 'active', 1)" >/dev/null
  DUP_ERR=$("$FLUTICS_CLI" action sales save_product --args "{\"id\":\"$(uuid)\",\"code\":\"$DUP_SKU\",\"name\":\"Novo $T\",\"inventory_item_id\":\"$DUP_ITEM\",\"list_price_minor\":200}" 2>&1 || true)
  expect "a code that already owns the item SKU is refused with the link message" "$(grep -c 'já está vinculado a outro produto' <<<"$DUP_ERR")" "1"
else
  echo "skip: the legacy-row step needs FLUTICS_PSQL"
fi

# 9. A workspace member with no groups cannot drive the actions that reach security-definer functions.
if [[ -n ${FLUTICS_PSQL:-} ]]; then
  NG="nogroup-$T@acme.test"
  $FLUTICS_PSQL -qc "insert into flutics.users (org_id, email, name, password_hash, source)
    select org_id, '$NG', 'Sem grupo', password_hash, 'local' from flutics.users where email = '$FLUTICS_EMAIL';
    insert into flutics.workspace_members (workspace_id, user_id)
    select w.id, u.id from flutics.workspaces w, flutics.users u
    where w.slug = '$FLUTICS_WORKSPACE' and u.email = '$NG';" >/dev/null
  export FLUTICS_CONFIG_DIR=$(mktemp -d)
  "$FLUTICS_CLI" login --url "$FLUTICS_URL" --email "$NG" --password-stdin < "$FLUTICS_PASSWORD_FILE" >/dev/null 2>&1
  ngact() { "$FLUTICS_CLI" action "$1" "$2" --args "$3" >/dev/null 2>&1 && echo accepted || echo refused; }
  expect "a user with no groups cannot replace a reservation" "$(ngact inventory replace_reservation_v1 "{\"sales_order_id\":\"$(uuid)\",\"revision\":1,\"source_key\":\"ng-$T\",\"payload\":[]}")" "refused"
  expect "a user with no groups cannot ensure an item" "$(ngact inventory ensure_item_v1 "{\"sku\":\"NG-$T\",\"name\":\"Sem grupo\"}")" "refused"
  expect "a user with no groups cannot apply a reservation result" "$(ngact sales apply_reservation_v1 "{\"order_id\":\"$(uuid)\",\"short\":0}")" "refused"
  unset FLUTICS_CONFIG_DIR
  expect "the refused ensure did not create the item" "$(qry inventory stock_list "{\"q\":\"NG-$T\"}" | jq -r "select(.sku==\"NG-$T\")|.sku" | wc -l | tr -d ' ')" "0"
else
  echo "skip: the no-group check needs FLUTICS_PSQL"
fi

finish
