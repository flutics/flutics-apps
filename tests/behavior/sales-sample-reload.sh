#!/usr/bin/env bash
# Behavior: clearing the sample twice and loading it again keeps what people created, also when it points at a demo record.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ACC=a0010000-0000-4000-8000-000000000002; PROD=d0010000-0000-4000-8000-000000000001; OPP=0a010000-0000-4000-8000-000000000002
quotes() { qry sales quotes_list "{\"account_id\":\"$ACC\",\"limit\":200}"; }

act sales seed_sample_data '{}' >/dev/null
Q=$(uuid); L=$(uuid); IT=$(uuid);
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$ACC\",\"opportunity_id\":\"$OPP\"}" >/dev/null
act sales save_price_list "{\"id\":\"$L\",\"name\":\"Lista $T\"}" >/dev/null
act sales save_price_list_item "{\"id\":\"$IT\",\"price_list_id\":\"$L\",\"product_id\":\"$PROD\",\"unit_price_minor\":777}" >/dev/null

act sales clear_sample_data '{}' >/dev/null
act sales clear_sample_data '{}' >/dev/null
act sales seed_sample_data '{}' >/dev/null
expect "the sample loaded again" "$(qry sales accounts_list | jq -r 'select(.legal_name=="Hotel Serra Azul Ltda")|.legal_name')" "Hotel Serra Azul Ltda"
expect "the person's quote on a demo customer survived" "$(quotes | jq -r "select(.id==\"$Q\")|.id")" "$Q"
expect "and is still linked to its deal" "$(qry sales quote_detail "{\"quote_id\":\"$Q\"}" | jq -r "select(.opportunity_stage!=null)|.opportunity_id")" "$OPP"
expect "the quote still has its customer" "$(qry sales accounts_list | jq -r "select(.id==\"$ACC\")|.id")" "$ACC"
expect "the person's price for a demo product survived" "$(qry sales price_list_items "{\"price_list_id\":\"$L\"}" | jq -r "select(.product_id==\"$PROD\")|.unit_price_minor")" "777"
expect "no live document number is used twice" "$(qry sales quotes_list '{"limit":200}' | jq -r .number | sort | uniq -d)" ""
act sales delete_quote "{\"quote_id\":\"$Q\"}" >/dev/null
finish
