#!/usr/bin/env bash
# Behavior: supplier and supplier-bill upsert actions (importer contract v1).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
ref() { echo "dolibarr:test:$T:$1"; }
sup_id() { qry inventory supplier_external_ref "{\"external_ref\":\"$1\"}" | jq -r .id; }
bill_id() { qry billing external_refs "{\"external_ref\":\"$1\"}" | jq -r 'select(.entity=="bill")|.id'; }

SUP=$(ref sup)
r1=$(act inventory upsert_supplier_v1 "{\"external_ref\":\"$SUP\",\"name\":\"Import supplier $T\"}")
expect "supplier create row_count" "$(echo "$r1" | jq -r .row_count)" "1"
id1=$(echo "$r1" | jq -r '.id // empty')
[[ -n $id1 ]] || id1=$(sup_id "$SUP")
r2=$(act inventory upsert_supplier_v1 "{\"external_ref\":\"$SUP\",\"name\":\"Import supplier $T renamed\"}")
expect "supplier reimport row_count" "$(echo "$r2" | jq -r .row_count)" "0"
expect "supplier same id" "$(sup_id "$SUP")" "$id1"
name=$(qry inventory supplier_detail "{\"supplier_id\":\"$id1\"}" | jq -r .name)
expect "supplier update name" "$name" "Import supplier $T renamed"

TS=$(ref sup-tax)
TAXN="98.$(printf '%03d' $((T % 1000))).$(printf '%03d' $((T / 1000 % 1000)))/0001-00"
act inventory upsert_supplier_v1 "{\"external_ref\":\"$TS\",\"name\":\"Tax $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"$TAXN\"}" >/dev/null
act inventory upsert_supplier_v1 "{\"external_ref\":\"$TS\",\"name\":\"Tax $T\"}" >/dev/null
dup=$(act inventory upsert_supplier_v1 "{\"external_ref\":\"$(ref sup-tax2)\",\"name\":\"Other $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"$TAXN\"}" 2>&1)
expect "supplier reimport without tax_id keeps it (second ref refused)" "$([[ $dup == *external_ref* ]] && echo refused)" "refused"

bad=$(act inventory upsert_supplier_v1 "{\"external_ref\":\"\",\"name\":\"x\"}" 2>&1)
expect "supplier blank external_ref refused" "$([[ $bad == *external_ref* || $bad == *UPSERT* ]] && echo refused)" "refused"
bad=$(act inventory upsert_supplier_v1 "{\"external_ref\":\"$(ref x)\",\"name\":\"\"}" 2>&1)
expect "supplier blank name refused" "$([[ $bad == *Nome* || $bad == *UPSERT* ]] && echo refused)" "refused"

BILL=$(ref bill)
due="2099-06-15"
r3=$(act billing upsert_bill_v1 "{\"external_ref\":\"$BILL\",\"supplier_name\":\"Supplier $T\",\"amount_minor\":50000,\"due_on\":\"$due\"}")
expect "bill create row_count" "$(echo "$r3" | jq -r .row_count)" "1"
bid1=$(bill_id "$BILL")
r4=$(act billing upsert_bill_v1 "{\"external_ref\":\"$BILL\",\"supplier_name\":\"Supplier $T\",\"amount_minor\":50000,\"due_on\":\"$due\"}")
expect "bill reimport row_count" "$(echo "$r4" | jq -r .row_count)" "0"
expect "bill same id" "$(bill_id "$BILL")" "$bid1"
act billing upsert_bill_v1 "{\"external_ref\":\"$BILL\",\"supplier_name\":\"Supplier $T updated\",\"amount_minor\":51000,\"due_on\":\"$due\",\"notes\":\"note\"}" >/dev/null
sup_name=$(qry billing bills_list "{}" | jq -r --arg id "$bid1" 'select(.id==$id)|.supplier')
expect "bill update supplier" "$sup_name" "Supplier $T updated"

BP=$(ref bill-paid)
act billing upsert_bill_v1 "{\"external_ref\":\"$BP\",\"supplier_name\":\"Paid $T\",\"amount_minor\":7000,\"due_on\":\"2020-01-10\",\"status\":\"paid\"}" >/dev/null
act billing upsert_bill_v1 "{\"external_ref\":\"$BP\",\"supplier_name\":\"Paid $T\",\"amount_minor\":7000,\"due_on\":\"2020-01-10\",\"status\":\"open\"}" >/dev/null
expect "paid bill stays paid on open reimport" "$(qry billing bills_list "{}" | jq -r --arg id "$(bill_id "$BP")" 'select(.id==$id)|.status')" "paid"

bad=$(act billing upsert_bill_v1 "{\"external_ref\":\"$(ref b2)\",\"supplier_name\":\"s\",\"amount_minor\":0,\"due_on\":\"$due\"}" 2>&1)
expect "bill amount zero refused" "$([[ $bad == *amount* || $bad == *UPSERT* ]] && echo refused)" "refused"
bad=$(act billing upsert_bill_v1 "{\"external_ref\":\"$(ref b3)\",\"supplier_name\":\"s\",\"amount_minor\":100,\"due_on\":\"$due\",\"status\":\"draft\"}" 2>&1)
expect "bill bad status refused" "$([[ $bad == *status* || $bad == *UPSERT* ]] && echo refused)" "refused"
bad=$(act billing upsert_bill_v1 "{\"external_ref\":\"$(ref b4)\",\"supplier_name\":\"s\",\"amount_minor\":100,\"due_on\":\"not-a-date\"}" 2>&1)
expect "bill bad due_on refused" "$([[ $bad == *due* || $bad == *UPSERT* ]] && echo refused)" "refused"

finish