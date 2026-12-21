#!/usr/bin/env bash
# Behavior: production BOM lists, snapshot on work orders, and isolated edits.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
B=$(uuid)
fail() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }

act production save_bom "{\"id\":\"$B\",\"product\":\"BOM QA $T\",\"sku\":\"BQ-$T\",\"output_qty\":2,\"components\":[{\"name\":\"Parafuso\",\"qty\":4,\"uom\":\"un\"},{\"name\":\"Base\",\"qty\":1,\"sku\":\"BS-$T\"}]}" >/dev/null
expect "bom saved" "$(qry production boms_list | jq -r "select(.id==\"$B\")|.product")" "BOM QA $T"

expect "invalid components rejected" "$(fail production save_bom "{\"id\":\"$(uuid)\",\"product\":\"X\",\"output_qty\":1,\"components\":[]}")" "rejected"

CR=$(uuid)
act production create_work_order "{\"title\":\"OP BOM $T\",\"qty\":4,\"bom_id\":\"$B\",\"client_ref\":\"$CR\",\"stage\":\"planejada\"}" >/dev/null
W=$(qry production work_orders_list '{"limit":500}' | jq -r "select(.title==\"OP BOM $T\")|.id")
expect "order has bom snapshot product" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$W\")|.bom.product")" "BOM QA $T"
expect "scaled first component qty" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$W\")|.bom.components[0].qty|tonumber")" "4"

act production save_bom "{\"id\":\"$B\",\"product\":\"BOM QA $T\",\"sku\":\"BQ-$T\",\"output_qty\":2,\"components\":[{\"name\":\"Parafuso\",\"qty\":99,\"uom\":\"un\"}]}" >/dev/null
expect "editing bom does not change order snapshot" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$W\")|.bom.components[0].qty|tonumber")" "4"

act production update_work_order "{\"id\":\"$W\",\"bom_id\":null}" >/dev/null
expect "clearing bom_id removes snapshot" "$(qry production work_orders_list '{"limit":500}' | jq -r "select(.id==\"$W\")|[.bom_id,.bom]|@json")" "[null,null]"

finish