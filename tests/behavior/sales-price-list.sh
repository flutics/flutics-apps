#!/usr/bin/env bash
# Behavior: product categories, and a customer price list that sets the price of new quote lines.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
price() { qry sales product_price "{\"account_id\":\"$1\",\"product_id\":\"$2\"}" | jq -r .unit_price_minor; }
line() { qry sales quote_lines_list "{\"quote_id\":\"$1\"}" | jq -r "select(.line_no==$2)|.unit_price_minor"; }
C=$(uuid); L=$(uuid); P1=$(uuid); P2=$(uuid); A1=$(uuid); A2=$(uuid)
# Categories
act sales save_category "{\"id\":\"$C\",\"name\":\"Cat $T\"}" >/dev/null
expect "a category with the same name (any case) is refused" "$(fails sales save_category "{\"id\":\"$(uuid)\",\"name\":\"CAT $T\"}")" "rejected"
act inventory save_item "{\"sku\":\"PL1-$T\",\"name\":\"Produto A $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act inventory save_item "{\"sku\":\"PL2-$T\",\"name\":\"Produto B $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
act sales save_product "{\"id\":\"$P1\",\"code\":\"PL1-$T\",\"name\":\"Produto A $T\",\"list_price_minor\":10000,\"category_id\":\"$C\"}" >/dev/null
act sales save_product "{\"id\":\"$P2\",\"code\":\"PL2-$T\",\"name\":\"Produto B $T\",\"list_price_minor\":5000}" >/dev/null
expect "the product list shows its category" "$(qry sales products_list "{\"q\":\"PL1-$T\"}" | jq -r .category_name)" "Cat $T"
expect "the category filter finds only its products" "$(qry sales products_list "{\"category_id\":\"$C\"}" | jq -r .code)" "PL1-$T"
expect "the category counts its products" "$(qry sales categories_list | jq -r "select(.id==\"$C\")|.products_count")" "1"
# Price list
act sales save_price_list "{\"id\":\"$L\",\"name\":\"Distribuidor $T\"}" >/dev/null
IT=$(uuid)
act sales save_price_list_item "{\"id\":\"$IT\",\"price_list_id\":\"$L\",\"product_id\":\"$P1\",\"unit_price_minor\":8000}" >/dev/null
expect "a second price for the same product in the list is refused" "$(fails sales save_price_list_item "{\"id\":\"$(uuid)\",\"price_list_id\":\"$L\",\"product_id\":\"$P1\",\"unit_price_minor\":7000}")" "rejected"
act sales save_account "{\"id\":\"$A1\",\"legal_name\":\"Distribuidora PL $T\",\"price_list_id\":\"$L\"}" >/dev/null
act sales save_account "{\"id\":\"$A2\",\"legal_name\":\"Varejo PL $T\"}" >/dev/null
expect "an account with the list pays the list price" "$(price "$A1" "$P1")" "8000"
expect "a product missing from the list keeps its list price" "$(price "$A1" "$P2")" "5000"
expect "an account without a list pays the list price" "$(price "$A2" "$P1")" "10000"
expect "the price query rejects no account" "$(price "$(uuid)" "$P1")" "10000"
# Quote time
Q1=$(uuid); Q2=$(uuid)
act sales save_quote "{\"id\":\"$Q1\",\"account_id\":\"$A1\"}" >/dev/null
act sales save_quote "{\"id\":\"$Q2\",\"account_id\":\"$A2\"}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q1\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":2}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q1\",\"line_no\":2,\"product_id\":\"$P2\",\"qty\":1}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q1\",\"line_no\":3,\"product_id\":\"$P1\",\"qty\":1,\"unit_price_minor\":7500}" >/dev/null
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q2\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":1}" >/dev/null
expect "a new line with no price takes the list price" "$(line "$Q1" 1)" "8000"
expect "a product outside the list takes its list price" "$(line "$Q1" 2)" "5000"
expect "an explicit price is kept" "$(line "$Q1" 3)" "7500"
expect "an account without a list gets the catalog price" "$(line "$Q2" 1)" "10000"
expect "the quote total uses the list price" "$(qry sales quote_detail "{\"quote_id\":\"$Q1\"}" | jq -r .total_minor)" "28500"
# Later changes do not touch existing lines; editing a line keeps its price
act sales save_price_list_item "{\"id\":\"$IT\",\"price_list_id\":\"$L\",\"product_id\":\"$P1\",\"unit_price_minor\":6000}" >/dev/null
expect "a price change does not rewrite lines already quoted" "$(line "$Q1" 1)" "8000"
expect "the new price applies to the next line" "$(price "$A1" "$P1")" "6000"
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q1\",\"line_no\":4,\"product_id\":\"$P1\",\"qty\":1}" >/dev/null
expect "the next line takes the new price" "$(line "$Q1" 4)" "6000"
# Revising a quote keeps its prices, even a zero one
Q3=$(uuid); N3=$(uuid)
act sales save_quote "{\"id\":\"$Q3\",\"account_id\":\"$A1\"}" >/dev/null
Z=$(uuid)
act sales save_quote_line "{\"id\":\"$Z\",\"quote_id\":\"$Q3\",\"line_no\":1,\"product_id\":\"$P1\",\"qty\":1}" >/dev/null
act sales save_quote_line "{\"id\":\"$Z\",\"unit_price_minor\":0}" >/dev/null
expect "editing a line to price 0 stays 0" "$(line "$Q3" 1)" "0"
act sales save_quote_line "{\"id\":\"$(uuid)\",\"quote_id\":\"$Q3\",\"line_no\":2,\"product_id\":\"$P2\",\"qty\":1,\"unit_price_minor\":1}" >/dev/null
act sales send_quote "{\"quote_id\":\"$Q3\"}" >/dev/null
act sales revise_quote "{\"quote_id\":\"$Q3\",\"new_id\":\"$N3\"}" >/dev/null
expect "a revision keeps the prices as they were" "$(line "$N3" 1)/$(line "$N3" 2)" "0/1"
# Archived list stops applying; removing an item falls back
act sales save_price_list "{\"id\":\"$L\",\"status\":\"archived\"}" >/dev/null
expect "an archived list no longer applies" "$(price "$A1" "$P1")" "10000"
act sales save_price_list "{\"id\":\"$L\",\"status\":\"active\"}" >/dev/null
act sales delete_price_list_item "{\"item_id\":\"$IT\"}" >/dev/null
expect "removing the item falls back to the list price" "$(price "$A1" "$P1")" "10000"
expect "the list reports its counts" "$(qry sales price_lists_list | jq -r "select(.id==\"$L\")|\"\(.items_count)/\(.accounts_count)\"")" "0/1"
finish
