#!/usr/bin/env bash
# Behavior: save_contact and save_account refuse an exact duplicate from an API caller unless allow_duplicate says it was reviewed.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
C=$(uuid); A=$(uuid)
act sales save_contact "{\"id\":\"$C\",\"full_name\":\"Dup Contato $T\",\"email\":\"Dup.$T@Example.test\"}" >/dev/null
refused "a second contact with the same e-mail (any case or spaces) is refused" act sales save_contact "{\"id\":\"$(uuid)\",\"full_name\":\"Outro Nome $T\",\"email\":\" dup.$T@example.test \"}"
expect "the same name with another e-mail is allowed" "$(act sales save_contact "{\"id\":\"$(uuid)\",\"full_name\":\"Dup Contato $T\",\"email\":\"outro.$T@example.test\"}" | jq -r .full_name)" "Dup Contato $T"
R=$(uuid)
expect "allow_duplicate creates it anyway" "$(act sales save_contact "{\"id\":\"$R\",\"full_name\":\"Revisado $T\",\"email\":\"dup.$T@example.test\",\"allow_duplicate\":true}" | jq -r .full_name)" "Revisado $T"
expect "the flag is not stored" "$(act sales save_contact "{\"id\":\"$R\",\"job_title\":\"Compras\"}" | jq -r .allow_duplicate)" "false"
expect "editing a contact does not collide with itself or its reviewed twin" "$(act sales save_contact "{\"id\":\"$C\",\"full_name\":\"Dup Contato $T\",\"job_title\":\"Vendas\"}" | jq -r .job_title)" "Vendas"
X=$(uuid)
act sales save_contact "{\"id\":\"$X\",\"full_name\":\"Troca $T\",\"email\":\"troca.$T@example.test\"}" >/dev/null
refused "editing a contact onto another contact's e-mail is refused" act sales save_contact "{\"id\":\"$X\",\"email\":\"outro.$T@example.test\"}"
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Dup Empresa $T Ltda\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"22.333.${T: -3}/0001-0${T: -1}\"}" >/dev/null
refused "a company with the same name (ignoring the legal suffix) is refused" act sales save_account "{\"id\":\"$(uuid)\",\"legal_name\":\"DUP EMPRESA $T S.A.\"}"
refused "a company with the same tax id (other format) is refused" act sales save_account "{\"id\":\"$(uuid)\",\"legal_name\":\"Nome Diferente $T\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"22333${T: -3}00010${T: -1}\"}"
expect "allow_duplicate creates a same-name company" "$(act sales save_account "{\"id\":\"$(uuid)\",\"legal_name\":\"Dup Empresa $T\",\"allow_duplicate\":true}" | jq -r .legal_name)" "Dup Empresa $T"
expect "editing a company does not collide with itself" "$(act sales save_account "{\"id\":\"$A\",\"payment_terms\":\"30 dias\"}" | jq -r .payment_terms)" "30 dias"
# Server-side paths that matched on their own still work: a lead whose company differs only by legal suffix converts.
L=$(uuid)
act sales save_lead "{\"id\":\"$L\",\"company\":\"DUP EMPRESA $T S.A.\",\"contact_name\":\"Lead $T\",\"email\":\"dup.$T@example.test\"}" >/dev/null
act sales set_lead_status "{\"id\":\"$L\",\"status\":\"qualified\"}" >/dev/null
act sales convert_lead "{\"id\":\"$L\"}" >/dev/null
expect "a lead reuses the company the duplicate check matches (no third copy)" "$(qry sales accounts_list "{\"q\":\"dup empresa $T\"}" | jq -s length)" "2"
expect "a qualified lead still converts" "$(qry sales leads_list | jq -r "select(.id==\"$L\")|.status")" "converted"
# Merging with a third live duplicate around must not trip the duplicate check.
M1=$(uuid); M2=$(uuid); M3=$(uuid)
for m in $M1 $M2 $M3; do act sales save_account "{\"id\":\"$m\",\"legal_name\":\"Trio $T\",\"allow_duplicate\":true}" >/dev/null; done
act sales merge_accounts "{\"keep_id\":\"$M1\",\"drop_id\":\"$M2\",\"fields\":{\"legal_name\":\"Trio $T\"}}" >/dev/null
expect "a merge works with a third duplicate live (two remain listed)" "$(qry sales accounts_list "{\"q\":\"trio $T\"}" | jq -s "length")" "2"
finish
