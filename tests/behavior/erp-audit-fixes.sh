#!/usr/bin/env bash
# Behavior: ERP audit fixes (E1 to E6 in docs/business-hub-gaps.md).
# Run after publishing apps/inventory and apps/billing to the local server.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { # refused <label> <command...>: the command must fail
  local label=$1; shift
  if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi
}
LOC=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 1p)
LOC2=$(qry inventory locations_list | jq -r 'select(.reservable==true)|.id' | sed -n 2p)
SKU="EA-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Auditoria $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":0,\"reorder_qty\":0}" >/dev/null
ITEM=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"$SKU\")|.id" | head -1)
bal() { qry inventory item_balances "{\"item_id\":\"$ITEM\"}" | jq -r "select(.location_code!=null)|\"\(.on_hand)/\(.reserved)\"" | head -1; }
mv() { act inventory post_movement "{\"kind\":\"$1\",\"item_id\":\"$ITEM\",$2,\"client_ref\":\"$(uuid)\"}"; }

ensure_email_from
echo "== E1 sending a purchase draft needs no explicit recipients"
SUP=$(uuid); SUPN="Forn Aud $T"
act inventory save_supplier "{\"id\":\"$SUP\",\"name\":\"$SUPN\"}" >/dev/null
act inventory save_supplier_contact "{\"id\":\"$(uuid)\",\"supplier_id\":\"$SUP\",\"full_name\":\"Contato $T\",\"email\":\"c$T@example.test\",\"receives_drafts\":true}" >/dev/null
act inventory save_item "{\"sku\":\"EB-$T\",\"name\":\"Compra $T\",\"kind\":\"component\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null
ITEMB=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"EB-$T\")|.id" | head -1)
act inventory save_supplier_item "{\"supplier_id\":\"$SUP\",\"item_id\":\"$ITEMB\",\"supplier_sku\":\"X$T\",\"price_minor\":1000,\"moq\":1,\"pack_qty\":1}" >/dev/null
act inventory generate_purchase_drafts "{\"scope\":\"low_stock\",\"supplier_id\":\"$SUP\"}" >/dev/null
DRAFT=$(qry inventory drafts_list | jq -r "select(.supplier==\"$SUPN\")|.id" | head -1)
act inventory approve_purchase_draft "{\"draft_id\":\"$DRAFT\"}" >/dev/null
act inventory send_purchase_draft "{\"draft_id\":\"$DRAFT\"}" >/dev/null
expect "draft is sent" "$(qry inventory drafts_list | jq -r "select(.id==\"$DRAFT\")|.status")" "sent"
expect "recipients come from the supplier contacts" "$(qry inventory draft_detail "{\"draft_id\":\"$DRAFT\"}" | jq -r .sent_to)" "c$T@example.test"

echo "== E2 reserved stock cannot be issued or transferred by hand"
mv receipt "\"to_location_id\":\"$LOC\",\"qty\":10" >/dev/null
act inventory reserve_for_order_v1 "{\"sales_order_id\":\"$(uuid)\",\"revision\":1,\"source_key\":\"ea-$T\",\"payload\":[{\"sales_order_line_id\":\"$(uuid)\",\"item_id\":\"$ITEM\",\"qty\":8}]}" >/dev/null
expect "10 on hand, 8 reserved" "$(bal)" "10/8"
refused "issue of 5 leaves less than the reserved 8" mv issue "\"from_location_id\":\"$LOC\",\"qty\":5"
refused "transfer of 5 would move reserved stock" mv transfer "\"from_location_id\":\"$LOC\",\"to_location_id\":\"$LOC2\",\"qty\":5"
expect "balance unchanged by refused movements" "$(bal)" "10/8"
mv issue "\"from_location_id\":\"$LOC\",\"qty\":2" >/dev/null
expect "issue of the 2 unreserved units works" "$(bal)" "8/8"

echo "== E3 transfer needs two different locations"
mv receipt "\"to_location_id\":\"$LOC\",\"qty\":5" >/dev/null
refused "transfer to the same location" mv transfer "\"from_location_id\":\"$LOC\",\"to_location_id\":\"$LOC\",\"qty\":1"

echo "== E4 count and adjustment need a reason"
refused "count without a reason" mv count "\"to_location_id\":\"$LOC\",\"qty\":20"
refused "adjustment with a blank reason" mv adjustment "\"to_location_id\":\"$LOC\",\"qty\":1,\"reason\":\"  \""
mv count "\"to_location_id\":\"$LOC\",\"qty\":20,\"reason\":\"Contagem do mes\"" >/dev/null
expect "count with a reason sets the balance" "$(bal)" "20/8"

echo "== E5 a bill entered by mistake can be cancelled while open"
BILL=$(uuid); SUPB="Fornecedor Aud $T"
act billing save_bill "{\"id\":\"$BILL\",\"supplier\":\"$SUPB\",\"due_date\":\"2026-12-20\",\"amount_minor\":9900}" >/dev/null
act billing void_bill "{\"id\":\"$BILL\"}" >/dev/null
expect "cancelled bill leaves the list" "$(qry billing bills_list | jq -r "select(.id==\"$BILL\")|.status" | wc -l)" "0"
refused "a cancelled bill cannot be paid" act billing pay_bill "{\"id\":\"$BILL\"}"
refused "a cancelled bill cannot be rewritten" act billing save_bill "{\"id\":\"$BILL\",\"supplier\":\"X\",\"due_date\":\"2026-12-20\",\"amount_minor\":1}"
PAID=$(uuid)
act billing save_bill "{\"id\":\"$PAID\",\"supplier\":\"$SUPB\",\"due_date\":\"2026-12-20\",\"amount_minor\":500}" >/dev/null
act billing pay_bill "{\"id\":\"$PAID\"}" >/dev/null
refused "a paid bill cannot be cancelled" act billing void_bill "{\"id\":\"$PAID\"}"
expect "paid bill stays paid" "$(qry billing bills_list | jq -r "select(.id==\"$PAID\")|.status")" "paid"

echo "== E6 invoice list shows the overdue amount, net of partial payments"
CL=$(uuid); act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Aud $T\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"AUD-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":110000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2020-01-10\",\"amount_minor\":50000},{\"due_date\":\"2099-01-10\",\"amount_minor\":60000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"AUD-$T\"}" | jq -r .id | head -1)
over() { qry billing invoices_list "{\"q\":\"AUD-$T\"}" | jq -r .overdue_minor; }
expect "past-due installment is overdue" "$(over)" "50000"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":20000}" >/dev/null
expect "a partial payment reduces the overdue amount" "$(over)" "30000"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":30000}" >/dev/null
expect "covering the past-due installment clears it" "$(over)" "0"
finish
