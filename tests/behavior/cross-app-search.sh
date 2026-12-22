#!/usr/bin/env bash
# Behavior: each app's search_all returns the right type, id and title; the workspace search merges them as the caller, so RLS applies; /links lists every record type.
# The RLS step needs alex@acme.test in sales but not in production/shipping/ops-admin/exec/viewer; it is skipped when alex cannot search.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
# ws <email> <method> <path> [json]: workspace-level API as that user (browser session, like ensure_email_from)
ws() {
  local jar csrf; jar=$(mktemp)
  csrf=$(jq -n --arg e "$1" --rawfile p "$FLUTICS_PASSWORD_FILE" '{email:$e,password:($p|rtrimstr("\n"))}' | curl -sf -c "$jar" -H 'Content-Type: application/json' -d @- "$FLUTICS_URL/api/v1/auth/login" | jq -r .csrf_token) || { rm -f "$jar"; return 1; }
  local body=() rc=0; [[ -n ${4:-} ]] && body=(-d "$4")
  curl -sf -b "$jar" -X "$2" -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' "${body[@]}" "$FLUTICS_URL/api/v1/w/$FLUTICS_WORKSPACE$3" || rc=$?
  rm -f "$jar"; return $rc
}
find() { jq -r --arg app "$2" --arg type "$3" --arg id "$4" '[.results[]|select(.app==$app and .type==$type and .id==$id)|.title]|first // "none"' <<<"$1"; }

ACC=$(uuid); CON=$(uuid); PRD=$(uuid); QUO=$(uuid); CLI=$(uuid); SUP=$(uuid); SHP_REF=$(uuid); LED=$(uuid)
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Busca Conta $T\"}" >/dev/null
act sales save_lead "{\"id\":\"$LED\",\"company\":\"Busca Lead $T\"}" >/dev/null
act sales save_contact "{\"id\":\"$CON\",\"full_name\":\"Busca Contato $T\"}" >/dev/null
act inventory save_item "{\"sku\":\"BUSCA-$T\",\"name\":\"Busca Produto $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"BUSCA-$T\",\"limit\":200}" | jq -r "select(.sku==\"BUSCA-$T\")|.id" | head -1)
act sales save_product "{\"id\":\"$PRD\",\"code\":\"BUSCA-$T\",\"name\":\"Busca Produto $T\",\"make_policy\":\"resell\",\"list_price_minor\":100}" >/dev/null
act sales save_quote "{\"id\":\"$QUO\",\"account_id\":\"$ACC\"}" >/dev/null
QNUM=$(qry sales quotes_list "{\"account_id\":\"$ACC\"}" | jq -r "select(.id==\"$QUO\")|.number")
[[ -n $QNUM ]] || { echo "FAIL: setup, quote has no number"; exit 1; }
act billing save_client "{\"id\":\"$CLI\",\"legal_name\":\"Busca Cliente $T\"}" >/dev/null
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"Busca Fornecedor $T\"}" >/dev/null
act production create_work_order "{\"title\":\"Busca OP $T\",\"qty\":1,\"client_ref\":\"$SHP_REF\"}" >/dev/null
WON=$(qry production work_orders_list "{\"q\":\"Busca OP $T\"}" | jq -r '"\(.id) \(.number)"' | head -1); WO=${WON% *}; WONUM=${WON#* }
[[ -n $WO && $WONUM != null ]] || { echo "FAIL: setup, work order not created"; exit 1; }
act shipping create_shipment "{\"client_ref\":\"$(uuid)\",\"title\":\"Busca Remessa $T\"}" >/dev/null
SHP=$(qry shipping shipments_list "{\"q\":\"Busca Remessa $T\"}" | jq -r .id | head -1)

# 1. each app's own search_all
one() { qry "$1" search_all "{\"q\":\"$2\"}" | jq -r --arg type "$3" --arg id "$4" 'select(.type==$type and .id==$id)|.title'; }
expect "sales account" "$(one sales "Busca Conta $T" account "$ACC")" "Busca Conta $T"
expect "sales contact" "$(one sales "Busca Contato $T" contact "$CON")" "Busca Contato $T"
expect "sales lead" "$(one sales "Busca Lead $T" lead "$LED")" "Busca Lead $T"
expect "sales product" "$(one sales "BUSCA-$T" product "$PRD")" "Busca Produto $T"
expect "sales quote by number" "$(one sales "$QNUM" quote "$QUO")" "$QNUM"
expect "billing client" "$(one billing "Busca Cliente $T" client "$CLI")" "Busca Cliente $T"
expect "inventory supplier" "$(one inventory "Busca Fornecedor $T" supplier "$SUP")" "Busca Fornecedor $T"
expect "inventory item by sku" "$(one inventory "BUSCA-$T" item "$ITEM")" "Busca Produto $T"
expect "production work order" "$(one production "Busca OP $T" work_order "$WO")" "$WONUM"
expect "shipping shipment" "$(one shipping "Busca Remessa $T" shipment "$SHP")" "Busca Remessa $T"
IN=$(qry inbox search_all '{"q":"a"}') || IN=FAIL
expect "inbox search_all runs (rows, if any, are conversations)" "$(jq -rs 'if all(.[]; .type=="conversation") then "yes" else "no" end' <<<"$IN" 2>/dev/null)" "yes"
SA=$(qry sales search_all '{"q":"a"}') || SA=FAIL
expect "at most 10 rows" "$([[ $SA != FAIL && $(wc -l <<<"$SA") -le 10 ]] && echo yes)" "yes"

# 1b. a deep link brings its record onto the first page even when the board would cut it off (limit 1, no due date sorts last)
first() { qry "$1" "$2" "$3" | jq -r .id | head -1; }
expect "work order list cuts the record at limit 1" "$([[ $(first production work_orders_list '{"limit":1}') != "$WO" ]] && echo cut)" "cut"
expect "focus_id brings the work order first" "$(first production work_orders_list "{\"limit\":1,\"focus_id\":\"$WO\"}")" "$WO"
expect "focus_id brings the shipment first" "$(first shipping shipments_list "{\"limit\":1,\"focus_id\":\"$SHP\"}")" "$SHP"

# 2. the workspace search merges them
R=$(ws "$FLUTICS_EMAIL" POST /search "{\"q\":\"$T\"}")
expect "merged: no app failed" "$(jq -c .errors <<<"$R")" "{}"
expect "merged: account path" "$(jq -r --arg id "$ACC" '.results[]|select(.id==$id)|.path' <<<"$R")" "/empresas/$ACC"
expect "merged: account" "$(find "$R" sales account "$ACC")" "Busca Conta $T"
expect "merged: client" "$(find "$R" billing client "$CLI")" "Busca Cliente $T"
expect "merged: supplier" "$(find "$R" inventory supplier "$SUP")" "Busca Fornecedor $T"
expect "merged: shipment" "$(find "$R" shipping shipment "$SHP")" "Busca Remessa $T"
L=$(ws "$FLUTICS_EMAIL" GET /links)
expect "links: shipping shipment" "$(jq -r .links.shipping.shipment <<<"$L")" "/shipments/{id}"
expect "links: inbox conversation" "$(jq -r .links.inbox.conversation <<<"$L")" "/conversas/{id}"
expect "links: sales lead" "$(jq -r .links.sales.lead <<<"$L")" "/leads/{id}"
expect "links: sales order" "$(jq -r .links.sales.order <<<"$L")" "/pedidos/{id}"
expect "links: billing invoice" "$(jq -r .links.billing.invoice <<<"$L")" "/faturas/{id}"
expect "links: inventory item" "$(jq -r .links.inventory.item <<<"$L")" "/item/{id}"
expect "links: production work_order" "$(jq -r .links.production.work_order <<<"$L")" "/orders/{id}"

# 3. RLS: a sales-only user finds the sales account but not production or shipping records
if A=$(ws alex@acme.test POST /search "{\"q\":\"$T\"}" 2>/dev/null); then
  expect "alex finds the sales account" "$(find "$A" sales account "$ACC")" "Busca Conta $T"
  expect "alex does not see the work order" "$(find "$A" production work_order "$WO")" "none"
  expect "alex does not see the shipment" "$(find "$A" shipping shipment "$SHP")" "none"
else
  echo "skip: alex@acme.test cannot search"
fi
finish
