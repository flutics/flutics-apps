#!/usr/bin/env bash
# Behavior: each app's search_all returns the right type, id and title; the workspace search merges them as the caller, so RLS applies; /links lists every record type.
# The RLS step needs alex@acme.test in sales but not in production/shipping/ops-admin/exec/viewer; it is skipped when alex cannot search.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
# ws <email> <method> <path> [json]: workspace-level API as that user (browser session, like ensure_email_from)
ws() {
  local jar csrf; jar=$(mktemp)
  csrf=$(jq -n --arg e "$1" --rawfile p "$FLUTICS_PASSWORD_FILE" '{email:$e,password:($p|rtrimstr("\n"))}' | curl -sf -c "$jar" -H 'Content-Type: application/json' -d @- "$FLUTICS_URL/api/v1/auth/login" | jq -r .csrf_token) || { rm -f "$jar"; return 1; }
  curl -sf -b "$jar" -X "$2" -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' ${4:+-d "$4"} "$FLUTICS_URL/api/v1/w/$FLUTICS_WORKSPACE$3"; rm -f "$jar"
}
find() { jq -r --arg app "$2" --arg type "$3" --arg id "$4" '[.results[]|select(.app==$app and .type==$type and .id==$id)|.title]|first // "none"' <<<"$1"; }

ACC=$(uuid); CON=$(uuid); PRD=$(uuid); QUO=$(uuid); CLI=$(uuid); SUP=$(uuid); SHP_REF=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Busca Conta $T\"}" >/dev/null
act sales save_contact "{\"id\":\"$CON\",\"full_name\":\"Busca Contato $T\"}" >/dev/null
act sales save_product "{\"id\":\"$PRD\",\"code\":\"BUSCA-$T\",\"name\":\"Busca Produto $T\",\"make_policy\":\"resell\",\"list_price_minor\":100}" >/dev/null
act sales save_quote "{\"id\":\"$QUO\",\"account_id\":\"$ACC\"}" >/dev/null
QNUM=$(qry sales quotes_list "{\"account_id\":\"$ACC\"}" | jq -r "select(.id==\"$QUO\")|.number")
act billing save_client "{\"id\":\"$CLI\",\"legal_name\":\"Busca Cliente $T\"}" >/dev/null
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"Busca Fornecedor $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"BUSCA-$T\",\"name\":\"Busca Item $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"BUSCA-$T\",\"limit\":200}" | jq -r "select(.sku==\"BUSCA-$T\")|.id" | head -1)
act production create_work_order "{\"title\":\"Busca OP $T\",\"qty\":1,\"client_ref\":\"$SHP_REF\"}" >/dev/null
WO=$(qry production work_orders_list "{\"q\":\"Busca OP $T\"}" | jq -r .id | head -1)
act shipping create_shipment "{\"client_ref\":\"$(uuid)\",\"title\":\"Busca Remessa $T\"}" >/dev/null
SHP=$(qry shipping shipments_list "{\"q\":\"Busca Remessa $T\"}" | jq -r .id | head -1)

# 1. each app's own search_all
one() { qry "$1" search_all "{\"q\":\"$2\"}" | jq -r --arg type "$3" --arg id "$4" 'select(.type==$type and .id==$id)|.title'; }
expect "sales account" "$(one sales "Busca Conta $T" account "$ACC")" "Busca Conta $T"
expect "sales contact" "$(one sales "Busca Contato $T" contact "$CON")" "Busca Contato $T"
expect "sales product" "$(one sales "BUSCA-$T" product "$PRD")" "Busca Produto $T"
expect "sales quote by number" "$(one sales "$QNUM" quote "$QUO")" "$QNUM"
expect "billing client" "$(one billing "Busca Cliente $T" client "$CLI")" "Busca Cliente $T"
expect "inventory supplier" "$(one inventory "Busca Fornecedor $T" supplier "$SUP")" "Busca Fornecedor $T"
expect "inventory item by sku" "$(one inventory "BUSCA-$T" item "$ITEM")" "Busca Item $T"
expect "production work order" "$(one production "Busca OP $T" work_order "$WO")" "$(qry production work_orders_list "{\"q\":\"Busca OP $T\"}" | jq -r .number | head -1)"
expect "shipping shipment" "$(one shipping "Busca Remessa $T" shipment "$SHP")" "Busca Remessa $T"
expect "inbox runs" "$(qry inbox search_all "{\"q\":\"zz$T\"}" | wc -l | tr -d ' ')" "0"
expect "at most 10 rows" "$([[ $(qry sales search_all '{"q":"a"}' | wc -l) -le 10 ]] && echo yes)" "yes"

# 2. the workspace search merges them
R=$(ws "$FLUTICS_EMAIL" POST /search "{\"q\":\"Busca\"}")
expect "merged: account" "$(find "$R" sales account "$ACC")" "Busca Conta $T"
expect "merged: client" "$(find "$R" billing client "$CLI")" "Busca Cliente $T"
expect "merged: supplier" "$(find "$R" inventory supplier "$SUP")" "Busca Fornecedor $T"
expect "merged: shipment" "$(find "$R" shipping shipment "$SHP")" "Busca Remessa $T"
L=$(ws "$FLUTICS_EMAIL" GET /links)
expect "links: sales order" "$(jq -r .links.sales.order <<<"$L")" "/pedidos/{id}"
expect "links: billing invoice" "$(jq -r .links.billing.invoice <<<"$L")" "/faturas/{id}"
expect "links: inventory item" "$(jq -r .links.inventory.item <<<"$L")" "/item/{id}"
expect "links: production work_order" "$(jq -r .links.production.work_order <<<"$L")" "/orders/{id}"

# 3. RLS: a sales-only user finds the sales account but not production or shipping records
if ws alex@acme.test POST /search '{"q":"Busca"}' >/dev/null 2>&1; then
  A=$(ws alex@acme.test POST /search "{\"q\":\"Busca\"}")
  expect "alex finds the sales account" "$(find "$A" sales account "$ACC")" "Busca Conta $T"
  expect "alex does not see the work order" "$(find "$A" production work_order "$WO")" "none"
  expect "alex does not see the shipment" "$(find "$A" shipping shipment "$SHP")" "none"
else
  echo "skip: alex@acme.test cannot search"
fi
finish
