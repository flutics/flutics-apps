#!/usr/bin/env bash
# Behavior: a merge in Sales is followed by Billing and Inbox, which keep plain Sales ids. Billing clients and
# Inbox conversations that pointed at the archived record show (and import as) the kept one.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
KA=$(uuid); DA=$(uuid); KC=$(uuid); DC=$(uuid)
act sales save_account "{\"id\":\"$KA\",\"legal_name\":\"Referencia Principal $T Ltda\",\"status\":\"active\"}" >/dev/null
act sales save_account "{\"id\":\"$DA\",\"allow_duplicate\":true,\"legal_name\":\"Referencia Principal $T\",\"status\":\"active\"}" >/dev/null
act sales save_contact "{\"id\":\"$KC\",\"full_name\":\"Referencia Contato $T\",\"email\":\"ref.$T@example.test\"}" >/dev/null
act sales save_contact "{\"id\":\"$DC\",\"allow_duplicate\":true,\"full_name\":\"Referencia Contato $T\",\"email\":\"ref.$T@example.test\"}" >/dev/null

# Billing: a client imported from the company that is later merged away
act billing import_client_from_sales "{\"sales_account_id\":\"$DA\"}" >/dev/null
act inbox seed_demo '{}' >/dev/null 2>&1 || true
CONV=$(qry inbox conversations_queue | jq -r '.id' | head -1)
act inbox link_sales_contact "{\"conversation_id\":\"$CONV\",\"sales_contact_id\":\"$DC\",\"sales_account_id\":\"$DA\"}" >/dev/null
clients() { qry billing clients_list "{\"q\":\"Referencia Principal $T\"}" | jq -r '.sales_account_id' | sort | tr '\n' ' '; }
expect "before the merge the client points at its own company" "$(clients)" "$DA "

act sales merge_accounts "{\"keep_id\":\"$KA\",\"drop_id\":\"$DA\",\"fields\":{}}" >/dev/null
act sales merge_contacts "{\"keep_id\":\"$KC\",\"drop_id\":\"$DC\",\"fields\":{}}" >/dev/null
expect "the client now points at the kept company" "$(clients)" "$KA "
act billing import_client_from_sales "{\"sales_account_id\":\"$DA\"}" >/dev/null
act billing import_client_from_sales "{\"sales_account_id\":\"$KA\"}" >/dev/null
expect "importing the archived or the kept company reuses the one client" "$(clients)" "$KA "
expect "the archived company imports nothing new" "$(qry billing clients_list "{\"q\":\"Referencia Principal $T\"}" | jq -s 'length')" "1"
expect "the conversation shows the kept contact and company" "$(qry inbox conversation_detail "{\"conversation_id\":\"$CONV\"}" | jq -r '[.sales_contact_id,.sales_account_id]|join(",")')" "$KC,$KA"
expect "the queue shows them too" "$(qry inbox conversations_queue | jq -r "select(.id==\"$CONV\")|[.sales_contact_id,.sales_account_id]|join(\",\")")" "$KC,$KA"
# a company merged away twice still resolves in one hop
K2=$(uuid)
act sales save_account "{\"id\":\"$K2\",\"allow_duplicate\":true,\"legal_name\":\"Referencia Principal $T S.A.\",\"status\":\"active\"}" >/dev/null
act sales merge_accounts "{\"keep_id\":\"$K2\",\"drop_id\":\"$KA\",\"fields\":{}}" >/dev/null
expect "a second merge keeps the chain to one hop" "$(clients)" "$K2 "
finish
