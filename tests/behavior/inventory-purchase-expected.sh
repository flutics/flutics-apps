#!/usr/bin/env bash
# Behavior: approving a purchase draft records the supplier delivery forecast, so Purchasing
# health can tell a late draft from one that is still on time.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
APPS=$("$FLUTICS_CLI" apps list --workspace "$FLUTICS_WORKSPACE" 2>/dev/null)
grep -qw inventory <<<"$APPS" || { echo "skip: inventory not installed"; exit 0; }
grep -qw command-center <<<"$APPS" || { echo "skip: command-center not installed"; exit 0; }

SUP=$(uuid)
SKU="EXP-$T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"Fornecedor Prazo $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item prazo $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .id)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEM\",\"price_minor\":1000,\"lead_time_days\":8}" >/dev/null
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item prazo $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":5}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"client_ref\":\"$(uuid)\"}" >/dev/null

DRAFT=$(qry inventory drafts_list '{"status":"draft"}' | jq -r "select(.supplier==\"Fornecedor Prazo $T\")|.id" | head -1)
expect "low stock opened a draft for the supplier" "$([[ -n $DRAFT ]] && echo yes || echo no)" "yes"
[[ -n $DRAFT ]] || finish
PAST=$(date -u -d '-2 day' +%F)
act inventory approve_purchase_draft "{\"draft_id\":\"$DRAFT\"}" >/dev/null
act inventory set_purchase_expected_on "{\"draft_id\":\"$DRAFT\",\"expected_on\":\"$PAST\"}" >/dev/null
expect "approved draft keeps the forecast date" "$(qry inventory drafts_list '{"status":"approved"}' | jq -r "select(.id==\"$DRAFT\")|.expected_on")" "$PAST"
expect "purchasing health sees the late draft" "$(qry command-center area_health | jq -r 'select(.slug=="purchasing")|(.overdue>0)')" "true"
finish
