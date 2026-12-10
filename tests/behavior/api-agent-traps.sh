#!/usr/bin/env bash
# Behavior: an API caller can drive Sales and Inventory from the manifests alone (D9).
# Run after publishing apps/sales and apps/inventory to the local server.
source "$(dirname "$0")/lib.sh"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T=$(date +%s%N | tail -c 9)
ACC=$(uuid); PROD=$(uuid); Q=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta API $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"API-$T\",\"name\":\"Produto API $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act sales save_product "{\"id\":\"$PROD\",\"code\":\"API-$T\",\"name\":\"Produto API $T\",\"list_price_minor\":5000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$PROD\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
expect "a retried accept without client_ref makes one order" "$(qry sales orders_list | jq -r "select(.quote_id==\"$Q\")|.id" | wc -l)" "1"
expect "accept_quote works without client_ref" "$(qry sales orders_list | jq -r "select(.quote_id==\"$Q\")|.status")" "draft"
# post_movement was hidden from agents; the manifest must expose it.
expect "post_movement is exposed to agents with confirmation" "$(awk '/^  - id: post_movement$/{f=1} f&&/agent:/{print $3 $4; exit}' "$ROOT/apps/inventory/flutics.yaml")" "enabled:true,"
act billing save_bill "{\"supplier\":\"Forn Api $T\",\"due_date\":\"2026-12-30\",\"amount_minor\":100}" >/dev/null
expect "save_bill creates without an id" "$(qry billing bills_list | jq -r "select(.supplier==\"Forn Api $T\")|.amount_minor")" "100"
finish
