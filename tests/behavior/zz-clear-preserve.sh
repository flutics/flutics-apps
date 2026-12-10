#!/usr/bin/env bash
# Behavior: the sample clears remove fixture rows only and keep rows a person created.
# Runs last (zz-) because it clears the inventory and billing fixtures for this workspace.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
grep -qw inventory <<<"$APPS" || { echo "skip: inventory not installed"; exit 0; }
grep -qw billing <<<"$APPS" || { echo "skip: billing not installed"; exit 0; }

echo "== inventory clear keeps a draft linked to a person's item"
SUP=$(uuid); SKU="CLR-$T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"Fornecedor Limpeza $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item limpeza $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .id)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM\",\"price_minor\":1000}" >/dev/null
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item limpeza $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":5}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"client_ref\":\"$(uuid)\"}" >/dev/null
DRAFT=$(qry inventory drafts_list '{"status":"draft"}' | jq -r "select(.supplier==\"Fornecedor Limpeza $T\")|.id" | head -1)
expect "the person's draft exists" "$([[ -n $DRAFT ]] && echo yes || echo no)" "yes"
act inventory clear_sample_data '{}' >/dev/null
expect "the person's item survived the clear" "$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .sku)" "$SKU"
expect "the person's draft survived the clear" "$(qry inventory drafts_list '{"status":"all"}' | jq -r "select(.id==\"$DRAFT\")|.id")" "$DRAFT"
expect "the fixture item was removed" "$(qry inventory stock_list '{"q":"LG-CUSN10"}' | jq -r .sku)" ""

echo "== billing clear keeps a real invoice"
CLI=$(uuid); REF=$(uuid)
act billing save_client "{\"id\":\"$CLI\",\"legal_name\":\"Cliente Limpeza $T\",\"trade_name\":\"Limpeza $T\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CLI\",\"lines\":[{\"description\":\"Serviço $T\",\"qty\":1,\"unit_price_minor\":1000,\"line_total_minor\":1000}],\"installments\":[{\"due_date\":\"$(date -u -d '+20 day' +%F)\",\"amount_minor\":1000}],\"client_ref\":\"$REF\"}" >/dev/null
INV=$(qry billing invoices_list "{\"client_id\":\"$CLI\",\"limit\":200}" | jq -r .id | head -1)
expect "the person's invoice exists" "$([[ -n $INV ]] && echo yes || echo no)" "yes"
act billing clear_sample '{}' >/dev/null
expect "the person's invoice survived the clear" "$(qry billing invoices_list "{\"client_id\":\"$CLI\",\"limit\":200}" | jq -r .id | head -1)" "$INV"
expect "the fixture invoice was removed" "$(qry billing invoices_list '{"limit":200}' | jq -r 'select((.number // "")|endswith("-0001"))|.number' | head -1)" ""
finish
