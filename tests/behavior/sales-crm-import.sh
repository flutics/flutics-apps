#!/usr/bin/env bash
# Behavior: CSV import checks every row on the server, follows the user's choice for duplicates, and is safe to retry.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
res() { qry sales import_result "{\"import_id\":\"$1\"}" | jq -r "[.created,.updated,.skipped,.failed]|join(\",\")"; }
named() { qry sales contacts_list "{\"q\":\"$1\",\"limit\":50}" | jq -s 'length'; }
E="dup.$T@example.test"
act sales save_contact "{\"id\":\"$(uuid)\",\"full_name\":\"Existente $T\",\"email\":\"$E\"}" >/dev/null
act sales save_contact "{\"id\":\"$(uuid)\",\"full_name\":\"Segunda Existente $T\",\"email\":\"dup2.$T@example.test\",\"job_title\":\"Antigo\"}" >/dev/null
ROWS=$(jq -nc --arg t "$T" '[
 {line:2,values:{full_name:("Nova Pessoa "+$t),email:("nova."+$t+"@example.test")},decision:"skip"},
 {line:3,values:{full_name:"Outro Nome",email:("DUP."+$t+"@Example.test")},decision:"skip"},
 {line:4,values:{full_name:("Criar Mesmo "+$t),email:("dup."+$t+"@example.test")},decision:"create"},
 {line:5,values:{full_name:"Atualizar",email:("dup2."+$t+"@example.test"),job_title:"Novo cargo"},decision:"update"},
 {line:6,values:{full_name:"",email:"x@example.test"},decision:"create"},
 {line:7,values:{full_name:("Email Ruim "+$t),email:"sem-arroba"},decision:"create"},
 {line:8,values:{full_name:("Nova Pessoa "+$t),email:("nova."+$t+"@example.test")},decision:"skip"},
 {line:9,values:{full_name:("Sem Decisao "+$t),email:("dup."+$t+"@example.test")}}]')
M=$(qry sales import_contact_matches "$(jq -nc --argjson r "$ROWS" '{rows:[$r[]|{line,full_name:.values.full_name,email:.values.email}]}')" | jq -r '.line' | tr '\n' ',')
expect "review finds the rows that repeat saved contacts" "$M" "3,4,5,9,"
I=$(uuid)
act sales import_contacts "{\"import_id\":\"$I\",\"rows\":$ROWS}" >/dev/null
expect "result counts created, updated, skipped and failed" "$(res "$I")" "2,1,3,2"
expect "a repeat of an earlier file row is matched against the row just created" "$(named "Nova Pessoa $T")" "1"
expect "a row marked create is imported even when it duplicates" "$(named "Criar Mesmo $T")" "1"
expect "update fills the saved contact" "$(qry sales contacts_list "{\"q\":\"dup2.$T\"}" | jq -r .job_title)" "Novo cargo"
expect "rows without a decision are skipped, not created" "$(named "Sem Decisao $T")" "0"
expect "the result lists the failed rows" "$(qry sales import_result "{\"import_id\":\"$I\"}" | jq -r '[.details[].line]|join(",")')" "6,7"
act sales import_contacts "{\"import_id\":\"$I\",\"rows\":$ROWS}" >/dev/null
expect "retrying with the same import id writes nothing" "$(named "Criar Mesmo $T")$(named "Nova Pessoa $T")" "11"
expect "an empty file is refused" "$(fails sales import_contacts "{\"import_id\":\"$(uuid)\",\"rows\":[]}")" "rejected"
BIG=$(jq -nc '[range(0;1001)|{line:(.+2),values:{full_name:"X"},decision:"skip"}]')
expect "more than 1000 rows is refused" "$(fails sales import_contacts "{\"import_id\":\"$(uuid)\",\"rows\":$BIG}")" "rejected"
# Companies
D="11222${T: -3}000${T: -3}"; D=${D:0:14}
act sales save_account "{\"id\":\"$(uuid)\",\"legal_name\":\"Casa Antiga $T Ltda\",\"tax_id_type\":\"none\"}" >/dev/null
CR=$(jq -nc --arg t "$T" --arg d "$D" '[
 {line:2,values:{legal_name:("Empresa Nova "+$t),tax_id:$d,segment:"retail",city:"Caxias do Sul",payment_terms:"30 dias"},decision:"skip"},
 {line:3,values:{legal_name:("CASA ANTIGA "+$t+" S.A.")},decision:"skip"},
 {line:4,values:{legal_name:("Documento Ruim "+$t),tax_id:"123"},decision:"create"},
 {line:5,values:{legal_name:("Segmento Ruim "+$t),segment:"foguetes"},decision:"create"},
 {line:6,values:{legal_name:("Casa Antiga "+$t),trade_name:("Casa Nova "+$t),payment_terms:"45 dias"},decision:"update"}]')
CM=$(qry sales import_account_matches "$(jq -nc --argjson r "$CR" '{rows:[$r[]|{line,legal_name:.values.legal_name,trade_name:.values.trade_name,tax_id:.values.tax_id}]}')" | jq -r '.line' | tr '\n' ',')
expect "company review finds the rows that repeat saved companies" "$CM" "3,6,"
CI=$(uuid)
act sales import_accounts "{\"import_id\":\"$CI\",\"rows\":$CR}" >/dev/null
expect "company result counts" "$(res "$CI")" "1,1,1,2"
A=$(qry sales accounts_list "{\"q\":\"Empresa Nova $T\"}")
expect "a 14-digit document becomes a CNPJ" "$(qry sales account_detail "{\"account_id\":\"$(jq -r .id <<<"$A")\"}" | jq -r '[.tax_id_type,.segment,.status]|join(",")')" "cnpj,retail,prospect"
expect "the city becomes the default delivery address" "$(qry sales addresses_list "{\"account_id\":\"$(jq -r .id <<<"$A")\"}" | jq -r '[.city,.kind,.is_default]|join(",")')" "Caxias do Sul,shipping,true"
expect "update changes the saved company only where the file has a value" "$(qry sales accounts_list "{\"q\":\"Casa Nova $T\"}" | jq -r '.legal_name')" "Casa Antiga $T Ltda"
# a malformed line number marks nothing but its own row
BI=$(uuid)
act sales import_contacts "{\"import_id\":\"$BI\",\"rows\":[{\"line\":\"abc\",\"values\":{\"full_name\":\"Linha Ruim $T\"},\"decision\":\"create\"},{\"line\":3,\"values\":{\"full_name\":\"Linha Boa $T\"},\"decision\":\"create\"}]}" >/dev/null
expect "a bad line number does not abort the import" "$(res "$BI")" "2,0,0,0"
finish
