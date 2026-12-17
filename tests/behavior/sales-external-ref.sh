#!/usr/bin/env bash
# Behavior: external_ref upserts are idempotent, adopt fallback keys, and link contacts safely.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
ref_row() { qry sales external_ref_lookup "{\"external_ref\":\"$1\"}"; }
ref_id() { ref_row "$1" | jq -r .id | head -1; }
ref_kind() { ref_row "$1" | jq -r .kind | head -1; }

# Account: idempotent upsert keeps caller id
AID=$(uuid)
AREF="acct-$T"
act sales upsert_account_v1 "{\"id\":\"$AID\",\"external_ref\":\"$AREF\",\"legal_name\":\"Empresa Ext $T Ltda\"}" >/dev/null
expect "account export kind" "$(ref_kind "$AREF")" "account"
expect "account export id" "$(ref_id "$AREF")" "$AID"
act sales upsert_account_v1 "{\"id\":\"$(uuid)\",\"external_ref\":\"$AREF\",\"legal_name\":\"Empresa Ext $T Ltda\",\"trade_name\":\"Fantasia $T\",\"line1\":\"Rua Um\",\"city\":\"Caxias do Sul\"}" >/dev/null
expect "account idempotent one export row" "$(ref_row "$AREF" | jq -s length)" "1"
expect "account id stable on retry" "$(ref_id "$AREF")" "$AID"
ADDR_N=$(qry sales addresses_list "{\"account_id\":\"$AID\"}" | jq -s 'length')
expect "default address not duplicated" "$ADDR_N" "1"
expect "address city updated" "$(qry sales addresses_list "{\"account_id\":\"$AID\"}" | jq -r .city)" "Caxias do Sul"

# Account: fallback adoption by tax id (row without external_ref)
TAX="1234567890${T: -1}"; TAX=${TAX:0:11}
A2=$(uuid)
act sales save_account "{\"id\":\"$A2\",\"legal_name\":\"Adopt Account $T\",\"tax_id\":\"$TAX\",\"tax_id_type\":\"cpf\"}" >/dev/null
ADOPT_REF="adopt-acct-$T"
act sales upsert_account_v1 "{\"external_ref\":\"$ADOPT_REF\",\"legal_name\":\"Adopt Account $T\",\"tax_id\":\"$TAX\"}" >/dev/null
expect "account fallback adopts external_ref" "$(ref_id "$ADOPT_REF")" "$A2"

# Contact: idempotent + link by account_external_ref twice
CREF="ct-$T"
CID=$(uuid)
act sales upsert_contact_v1 "{\"id\":\"$CID\",\"external_ref\":\"$CREF\",\"full_name\":\"Pessoa $T\",\"email\":\"person.$T@example.test\",\"account_external_ref\":\"$AREF\",\"role\":\"buyer\"}" >/dev/null
act sales upsert_contact_v1 "{\"external_ref\":\"$CREF\",\"full_name\":\"Pessoa $T\",\"email\":\"person.$T@example.test\",\"account_external_ref\":\"$AREF\"}" >/dev/null
expect "contact idempotent" "$(ref_id "$CREF")" "$CID"
LINKS=$(qry sales account_contacts "{\"account_id\":\"$AID\",\"contact_id\":\"$CID\"}" | jq -s 'length')
expect "one account-contact link" "$LINKS" "1"
expect "unknown account rejected" "$(fails sales upsert_contact_v1 "{\"external_ref\":\"ghost-$T\",\"full_name\":\"X\",\"email\":\"ghost.$T@example.test\",\"account_external_ref\":\"no-such-$T\"}")" "rejected"

# Contact: email fallback adoption
CEM="fallback.$T@example.test"
C3=$(uuid)
act sales save_contact "{\"id\":\"$C3\",\"full_name\":\"Email Only $T\",\"email\":\"$CEM\"}" >/dev/null
C_ADOPT="adopt-ct-$T"
act sales upsert_contact_v1 "{\"external_ref\":\"$C_ADOPT\",\"full_name\":\"Email Only $T\",\"email\":\"$CEM\"}" >/dev/null
expect "contact email fallback" "$(ref_id "$C_ADOPT")" "$C3"

# Product: inventory item first, idempotent upsert
SKU="ER-$T"
act inventory save_item "{\"sku\":\"$SKU\",\"name\":\"Item upsert $T\",\"kind\":\"finished_good\",\"uom\":\"un\"}" >/dev/null
ITEM=$(qry inventory stock_list "{\"q\":\"$SKU\"}" | jq -r .id)
PID=$(uuid)
PREF="prod-$T"
act sales upsert_product_v1 "{\"id\":\"$PID\",\"external_ref\":\"$PREF\",\"sku\":\"$SKU\",\"name\":\"Produto $T\",\"list_price_minor\":\"4500\"}" >/dev/null
act sales upsert_product_v1 "{\"external_ref\":\"$PREF\",\"sku\":\"$SKU\",\"name\":\"Produto $T\",\"list_price_minor\":\"5000\"}" >/dev/null
expect "product idempotent" "$(ref_id "$PREF")" "$PID"
expect "product one export row" "$(ref_row "$PREF" | jq -s length)" "1"

# Product: SKU fallback without external_ref on existing row
SKU2="ER2-$T"
P4=$(uuid)
act inventory save_item "{\"sku\":\"$SKU2\",\"name\":\"Item2 $T\",\"kind\":\"finished_good\",\"uom\":\"cx\"}" >/dev/null
act sales save_product "{\"id\":\"$P4\",\"code\":\"$SKU2\",\"name\":\"Legado $T\",\"make_policy\":\"resell\",\"inventory_item_id\":\"$(qry inventory stock_list "{\"q\":\"$SKU2\"}" | jq -r .id)\"}" >/dev/null
P_ADOPT="adopt-prod-$T"
act sales upsert_product_v1 "{\"external_ref\":\"$P_ADOPT\",\"sku\":\"$SKU2\",\"name\":\"Legado $T\"}" >/dev/null
expect "product sku fallback" "$(ref_id "$P_ADOPT")" "$P4"
act sales upsert_product_v1 "{\"sku\":\"$SKU\",\"name\":\"Produto $T\"}" >/dev/null
expect "sku-only re-import of a referenced product" "$?" "0"
act sales upsert_account_v1 "{\"legal_name\":\"Adopt Account $T\",\"tax_id\":\"$TAX\",\"country\":\"BR\"}" >/dev/null
expect "tax-id-only re-import of a referenced account" "$?" "0"
expect "country alone adds no address" "$(qry sales addresses_list "{\"account_id\":\"$A2\"}" | jq -s 'length')" "0"
act sales upsert_contact_v1 "{\"full_name\":\"Email Only $T\",\"email\":\"$CEM\"}" >/dev/null
expect "email-only re-import of a referenced contact" "$?" "0"
expect "unknown account id rejected" "$(fails sales upsert_contact_v1 "{\"external_ref\":\"ghost2-$T\",\"full_name\":\"X\",\"account_id\":\"$(uuid)\"}")" "rejected"
# Role and document type follow the source
act sales upsert_contact_v1 "{\"external_ref\":\"$CREF\",\"full_name\":\"Pessoa $T\",\"account_external_ref\":\"$AREF\",\"role\":\"finance\"}" >/dev/null
expect "role updated on re-import" "$(qry sales account_contacts "{\"account_id\":\"$AID\",\"contact_id\":\"$CID\"}" | jq -r .role)" "finance"
act sales upsert_account_v1 "{\"external_ref\":\"$ADOPT_REF\",\"legal_name\":\"Adopt Account $T\",\"tax_id\":\"9${T: -8}\"}" >/dev/null
expect "changed document drops the old type" "$(qry sales account_detail "{\"account_id\":\"$A2\"}" | jq -r .tax_id_type)" "other"

# A merged-away ref keeps resolving and never creates or overwrites
act sales merge_accounts "{\"keep_id\":\"$AID\",\"drop_id\":\"$A2\",\"fields\":{}}" >/dev/null
act sales upsert_account_v1 "{\"external_ref\":\"$ADOPT_REF\",\"legal_name\":\"Stale $T\"}" >/dev/null
expect "merged account ref resolves to the kept one" "$(ref_id "$ADOPT_REF")" "$AID"
expect "merged account ref does not overwrite" "$(qry sales account_detail "{\"account_id\":\"$AID\"}" | jq -r .legal_name)" "Empresa Ext $T Ltda"
act sales merge_contacts "{\"keep_id\":\"$CID\",\"drop_id\":\"$C3\",\"fields\":{}}" >/dev/null
act sales upsert_contact_v1 "{\"external_ref\":\"$C_ADOPT\",\"full_name\":\"Stale $T\",\"account_external_ref\":\"$ADOPT_REF\"}" >/dev/null
expect "merged contact ref resolves to the kept one" "$(ref_id "$C_ADOPT")" "$CID"

# Product: Inventory's name wins for an explicit item; SKU case does not duplicate
SKU3="ER3-$T"
act inventory save_item "{\"sku\":\"$SKU3\",\"name\":\"Item3 $T\",\"kind\":\"finished_good\",\"uom\":\"cx\"}" >/dev/null
I3=$(qry inventory stock_list "{\"q\":\"$SKU3\"}" | jq -r .id)
act sales upsert_product_v1 "{\"external_ref\":\"p3-$T\",\"sku\":\"OTHER-$T\",\"name\":\"Outro $T\",\"inventory_item_id\":\"$I3\"}" >/dev/null
P3=$(ref_id "p3-$T")
expect "explicit item sets code, name and unit" "$(qry sales product_detail "{\"product_id\":\"$P3\"}" | jq -r '[.code,.name,.uom]|join(",")')" "$SKU3,Item3 $T,cx"
act sales upsert_product_v1 "{\"sku\":\"${SKU3,,}\",\"name\":\"Outro $T\"}" >/dev/null
expect "sku case does not duplicate" "$?" "0"
expect "unknown item id rejected" "$(fails sales upsert_product_v1 "{\"external_ref\":\"p4-$T\",\"sku\":\"NOPE-$T\",\"name\":\"X\",\"inventory_item_id\":\"$(uuid)\"}")" "rejected"
finish