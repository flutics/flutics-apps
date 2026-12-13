#!/usr/bin/env bash
# Behavior: a confirmed order downloads as a core PDF and is e-mailed to the order contact; every attempt is recorded.
# Needs apps/sales published and the order document declared (scripts/declare-documents.sh sales <workspace> order order_document pedido.pdf).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
"$(dirname "$0")/../../scripts/declare-documents.sh" sales "$FLUTICS_WORKSPACE" order order_document pedido.pdf >/dev/null
ensure_email_from

ACC=$(uuid); CT=$(uuid); PROD=$(uuid); Q=$(uuid); TO="pedido$T@example.test"
act sales save_account "{\"id\":\"$ACC\",\"legal_name\":\"Conta Pedido PDF $T\"}" >/dev/null
act sales save_contact "{\"id\":\"$CT\",\"full_name\":\"Contato Pedido $T\",\"email\":\"$TO\"}" >/dev/null
act inventory save_item "{\"sku\":\"PPE-$T\",\"name\":\"Item PPE $T\",\"kind\":\"finished_good\",\"uom\":\"un\",\"min_qty\":5,\"reorder_qty\":10}" >/dev/null
IT=$(qry inventory stock_list '{"limit":200}' | jq -r "select(.sku==\"PPE-$T\")|.id" | head -1)
act sales save_product "{\"id\":\"$PROD\",\"code\":\"PPE-$T\",\"name\":\"Prod PPE $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$IT\",\"list_price_minor\":5000}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\",\"contact_id\":\"$CT\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q\",\"line_no\":1,\"product_id\":\"$PROD\",\"qty\":2,\"unit_price_minor\":5000}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q\"}" >/dev/null
act sales accept_quote "{\"quote_id\":\"$Q\"}" >/dev/null
ORD=$(qry sales orders_list | jq -r "select(.quote_id==\"$Q\")|.id")
NUM=$(qry sales order_detail "{\"order_id\":\"$ORD\"}" | jq -r .number)

echo "== the order document is a PDF"
expect "document data has the line" "$(qry sales order_document "{\"id\":\"$ORD\"}" | jq -r '"\(.number)/\(.qty)/\(.total)"')" "$NUM/2 un/BRL 100.00"
expect "core renders it as a PDF" "$(render_pdf sales order "$ORD")" "%PDF-1.4"

echo "== the recipient is the order contact"
expect "contact of the source quote" "$(qry sales order_email_to "{\"order_id\":\"$ORD\"}" | jq -r .email)" "$TO"

echo "== a draft order cannot be e-mailed"
if act sales email_order "{\"order_id\":\"$ORD\",\"to_email\":\"$TO\",\"number\":\"$NUM\",\"summary\":\"x\"}" >/dev/null 2>&1; then expect "draft refused" "accepted" "refused"; else expect "draft refused" "refused" "refused"; fi
act sales confirm_order "{\"order_id\":\"$ORD\"}" >/dev/null

echo "== e-mail to the contact is queued and recorded"
act sales email_order "{\"order_id\":\"$ORD\",\"to_email\":\"$TO\",\"number\":\"$NUM\",\"summary\":\"Itens do pedido\"}" >/dev/null
expect "log row is queued for the contact" "$(qry sales order_emails_list "{\"order_id\":\"$ORD\"}" | jq -r '"\(.status)/\(.to_email)"')" "queued/$TO"
expect "core queued the message" "$(outbox_subject "$TO")" "Pedido de venda $NUM"

echo "== a stranger address is refused and not recorded"
if act sales email_order "{\"order_id\":\"$ORD\",\"to_email\":\"estranho$T@example.test\",\"number\":\"$NUM\",\"summary\":\"x\"}" >/dev/null 2>&1; then expect "stranger refused" "accepted" "refused"; else expect "stranger refused" "refused" "refused"; fi
expect "still one log row" "$(qry sales order_emails_list "{\"order_id\":\"$ORD\"}" | wc -l | tr -d ' ')" "1"

echo "== a failed attempt is recorded with its reason"
act sales log_order_email_failure "{\"order_id\":\"$ORD\",\"to_email\":\"$TO\",\"detail\":\"sem servidor de e-mail\"}" >/dev/null
expect "newest row is the failure" "$(qry sales order_emails_list "{\"order_id\":\"$ORD\"}" | jq -r '"\(.status)/\(.detail)"' | head -1)" "failed/sem servidor de e-mail"
if act sales log_order_email_failure "{\"order_id\":\"$ORD\",\"to_email\":\"estranho$T@example.test\",\"detail\":\"x\"}" >/dev/null 2>&1; then expect "forged failure refused" "accepted" "refused"; else expect "forged failure refused" "refused" "refused"; fi
finish
