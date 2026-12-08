#!/usr/bin/env bash
# Behavior: duplicate finder and merge for contacts and companies. The kept record takes the picked values,
# the other is archived, and its history, deals, quotes, orders and links move over.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
fails() { act "$@" >/dev/null 2>&1 && echo accepted || echo rejected; }
cnt() { jq -s 'length'; }
pairs() { qry sales "$1" | jq -r "select(.a.id==\"$2\" and .b.id==\"$3\" or .a.id==\"$3\" and .b.id==\"$2\")|.reasons|join(\",\")"; }
# ---- contacts
K=$(uuid); D=$(uuid); A1=$(uuid); A2=$(uuid)
act sales save_account "{\"id\":\"$A1\",\"legal_name\":\"Empresa Um $T\"}" >/dev/null
act sales save_account "{\"id\":\"$A2\",\"legal_name\":\"Empresa Dois $T\"}" >/dev/null
act sales save_contact "{\"id\":\"$K\",\"full_name\":\"Duplo Contato $T\",\"email\":\"duplo.$T@example.test\",\"job_title\":\"Compradora\"}" >/dev/null
act sales save_contact "{\"id\":\"$D\",\"allow_duplicate\":true,\"full_name\":\"DUPLO contato $T\",\"email\":\"duplo.$T@example.test\",\"phone\":\"(54) 97766-${T: -4}\",\"instagram_handle\":\"duplo_$T\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$A1\",\"contact_id\":\"$K\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$A1\",\"contact_id\":\"$D\",\"is_primary\":true}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$A2\",\"contact_id\":\"$D\",\"role\":\"finance\"}" >/dev/null
act sales log_activity "{\"contact_id\":\"$D\",\"kind\":\"call\",\"subject\":\"Ligação do duplicado $T\"}" >/dev/null
act sales create_opportunity "{\"title\":\"Negócio do duplicado $T\",\"contact_id\":\"$D\"}" >/dev/null
expect "the finder lists the pair with its reasons" "$(pairs contact_duplicate_pairs "$K" "$D")" "mesmo e-mail,mesmo nome"
expect "a pick from outside the two records is refused" "$(fails sales merge_contacts "{\"keep_id\":\"$K\",\"drop_id\":\"$D\",\"fields\":{\"full_name\":\"Nome Inventado\"}}")" "rejected"
expect "a field outside the allow-list is refused" "$(fails sales merge_contacts "{\"keep_id\":\"$K\",\"drop_id\":\"$D\",\"fields\":{\"owner\":\"$(uuid)\"}}")" "rejected"
expect "merging a record with itself is refused" "$(fails sales merge_contacts "{\"keep_id\":\"$K\",\"drop_id\":\"$K\",\"fields\":{}}")" "rejected"
expect "nothing changed after the refusals" "$(qry sales contacts_list "{\"q\":\"duplo.$T\"}" | cnt)" "2"
act sales merge_contacts "{\"keep_id\":\"$K\",\"drop_id\":\"$D\",\"fields\":{\"phone\":\"(54) 97766-${T: -4}\",\"instagram_handle\":\"duplo_$T\"}}" >/dev/null
expect "the archived contact leaves the list" "$(qry sales contacts_list "{\"q\":\"duplo.$T\"}" | cnt)" "1"
expect "the kept contact takes the picked values and keeps the rest" "$(qry sales contact_detail "{\"contact_id\":\"$K\"}" | jq -r '[.job_title,.phone,.instagram_handle]|join(",")')" "Compradora,(54) 97766-${T: -4},duplo_$T"
expect "activities move to the kept contact" "$(qry sales activities_list "{\"contact_id\":\"$K\"}" | jq -c 'select(.subject=="Ligação do duplicado '$T'")' | cnt)" "1"
expect "the merge leaves a note" "$(qry sales activities_list "{\"contact_id\":\"$K\"}" | jq -c 'select(.subject=="Contatos mesclados")' | cnt)" "1"
expect "deals move to the kept contact" "$(qry sales pipeline "{\"contact_id\":\"$K\"}" | jq -c "select(.contact_id==\"$K\" and .title==\"Negócio do duplicado $T\")" | cnt)" "1"
expect "links move over; a company both worked for keeps one link, still primary" "$(qry sales account_contacts "{\"contact_id\":\"$K\"}" | jq -r '[.account_name+":"+(.is_primary|tostring)]|join("")' | sort | tr '\n' ' ')" "Empresa Dois $T:false Empresa Um $T:true "
expect "the pair is gone from the finder" "$(pairs contact_duplicate_pairs "$K" "$D")" ""
# ---- companies
KA=$(uuid); DA=$(uuid); C1=$(uuid); Q=$(uuid); O=$(uuid)
act sales save_account "{\"id\":\"$KA\",\"legal_name\":\"Casa Gêmea $T Ltda\",\"status\":\"prospect\"}" >/dev/null
act sales save_account "{\"id\":\"$DA\",\"allow_duplicate\":true,\"legal_name\":\"CASA GEMEA $T\",\"trade_name\":\"Gêmea $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"55.${T: -3}.${T:0:3}/0001-0${T: -1}\",\"payment_terms\":\"28 dias\",\"status\":\"active\"}" >/dev/null
act sales save_contact "{\"id\":\"$C1\",\"full_name\":\"Contato Gêmeo $T\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$KA\",\"contact_id\":\"$C1\"}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$DA\",\"contact_id\":\"$C1\",\"is_primary\":true}" >/dev/null
act sales link_contact "{\"id\":\"$(uuid)\",\"account_id\":\"$DA\",\"contact_id\":\"$K\"}" >/dev/null
act sales save_address "{\"id\":\"$(uuid)\",\"account_id\":\"$DA\",\"city\":\"Bento Gonçalves\",\"is_default\":true}" >/dev/null
act sales log_activity "{\"account_id\":\"$DA\",\"kind\":\"visit\",\"subject\":\"Visita na gêmea $T\"}" >/dev/null
act sales save_quote "{\"id\":\"$Q\",\"account_id\":\"$DA\"}" >/dev/null
act sales save_order "{\"id\":\"$O\",\"account_id\":\"$DA\"}" >/dev/null
expect "the finder lists the companies with their reasons" "$(pairs account_duplicate_pairs "$KA" "$DA")" "mesmo nome"
expect "a company pick from outside the two records is refused" "$(fails sales merge_accounts "{\"keep_id\":\"$KA\",\"drop_id\":\"$DA\",\"fields\":{\"payment_terms\":\"90 dias\"}}")" "rejected"
act sales merge_accounts "{\"keep_id\":\"$KA\",\"drop_id\":\"$DA\",\"fields\":{\"trade_name\":\"Gêmea $T\",\"tax_id\":\"55.${T: -3}.${T:0:3}/0001-0${T: -1}\",\"payment_terms\":\"28 dias\",\"status\":\"active\"}}" >/dev/null
expect "the archived company leaves the list" "$(qry sales accounts_list "{\"q\":\"gemea $T\"}" | cnt)" "0"
expect "the kept company takes the picked values, and the document brings its type" "$(qry sales account_detail "{\"account_id\":\"$KA\"}" | jq -r '[.legal_name,.trade_name,.tax_id_type,.payment_terms,.status]|join(",")')" "Casa Gêmea $T Ltda,Gêmea $T,cnpj,28 dias,active"
expect "quotes and orders move to the kept company" "$(qry sales quotes_list "{\"account_id\":\"$KA\"}" | cnt)$(qry sales orders_list "{\"account_id\":\"$KA\"}" | jq -s '[.[]|select(.id=="'$O'")]|length')" "11"
expect "activities and addresses move over, and the dropped default carries over when the kept company has none" "$(qry sales activities_list "{\"account_id\":\"$KA\"}" | jq -c 'select(.subject=="Visita na gêmea '$T'")' | cnt)$(qry sales addresses_list "{\"account_id\":\"$KA\"}" | jq -r 'select(.city=="Bento Gonçalves")|.is_default' | tr '\n' ',')" "1true,"
expect "a contact linked to both keeps one link and the other contact moves over" "$(qry sales account_contacts "{\"account_id\":\"$KA\"}" | cnt)" "2"
expect "the dropped company's primary contact stays primary when the kept one had none" "$(qry sales account_contacts "{\"account_id\":\"$KA\"}" | jq -r 'select(.is_primary)|.contact_id')" "$C1"
expect "the merge leaves a note" "$(qry sales activities_list "{\"account_id\":\"$KA\"}" | jq -c 'select(.subject=="Empresas mescladas")' | cnt)" "1"
# ---- who may merge: a salesperson who is not a manager cannot
if FLUTICS_EMAIL=alex@acme.test login; then
  export FLUTICS_EMAIL=alex@acme.test
  if [[ $(qry sales can_merge | jq -r .merge) == false ]]; then
    X=$(uuid); Y=$(uuid)
    act sales save_contact "{\"id\":\"$X\",\"full_name\":\"Par Vendedor $T\"}" >/dev/null
    act sales save_contact "{\"id\":\"$Y\",\"full_name\":\"Par Vendedor $T\"}" >/dev/null
    expect "a salesperson who is not a manager cannot merge contacts" "$(fails sales merge_contacts "{\"keep_id\":\"$X\",\"drop_id\":\"$Y\",\"fields\":{}}")" "rejected"
    expect "nor companies" "$(fails sales merge_accounts "{\"keep_id\":\"$KA\",\"drop_id\":\"$A1\",\"fields\":{}}")" "rejected"
  else echo "skip: alex@acme.test is a sales manager here"; fi
  export FLUTICS_EMAIL=admin@acme.test; login
else
  echo "skip: alex@acme.test cannot sign in"
fi
finish
