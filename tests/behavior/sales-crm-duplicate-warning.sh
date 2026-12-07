#!/usr/bin/env bash
# Behavior: the match queries behind the duplicate warning in the contact and company forms.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
C=$(uuid); A=$(uuid)
cnt() { jq -s 'length'; }
act sales save_contact "{\"id\":\"$C\",\"full_name\":\"Álvaro Água $T\",\"email\":\"Alvaro.$T@Example.test\",\"phone\":\"(54) 98877-${T: -4}\"}" >/dev/null
expect "same e-mail matches, ignoring case and spaces" "$(qry sales contacts_match "{\"email\":\" alvaro.$T@example.test \"}" | jq -r '.reasons|join(",")')" "mesmo e-mail"
expect "same name matches, ignoring accents and case" "$(qry sales contacts_match "{\"name\":\"ALVARO agua $T\"}" | jq -r '.reasons|join(",")')" "mesmo nome"
expect "same phone matches with another format" "$(qry sales contacts_match "{\"phone\":\"+55 54 98877 ${T: -4}\"}" | jq -r '.reasons|join(",")')" "mesmo telefone"
expect "a typed WhatsApp number matches the saved phone" "$(qry sales contacts_match "{\"whatsapp\":\"(54) 98877-${T: -4}\"}" | jq -r '.reasons|join(",")')" "mesmo telefone"
expect "several reasons are listed together" "$(qry sales contacts_match "{\"email\":\"alvaro.$T@example.test\",\"name\":\"Álvaro Água $T\"}" | jq -r '.reasons|join(",")')" "mesmo e-mail,mesmo nome"
expect "the record being edited is not its own duplicate" "$(qry sales contacts_match "{\"email\":\"alvaro.$T@example.test\",\"exclude_id\":\"$C\"}" | cnt)" "0"
expect "a short number is not a phone match" "$(qry sales contacts_match '{"phone":"1234567"}' | cnt)" "0"
expect "an unrelated contact matches nothing" "$(qry sales contacts_match "{\"email\":\"ninguem.$T@example.test\",\"name\":\"Ninguém Aqui $T\"}" | cnt)" "0"
act sales save_account "{\"id\":\"$A\",\"legal_name\":\"Distribuidora Água Viva $T Ltda\",\"tax_id_type\":\"cnpj\",\"tax_id\":\"11.222.${T: -3}/0001-9${T: -1}\"}" >/dev/null
expect "company name matches without the legal suffix" "$(qry sales accounts_match "{\"legal_name\":\"DISTRIBUIDORA AGUA VIVA $T S.A.\"}" | jq -r '.reasons|join(",")')" "mesmo nome"
expect "company document matches without punctuation" "$(qry sales accounts_match "{\"legal_name\":\"Outro Nome $T\",\"tax_id\":\"11222${T: -3}00019${T: -1}\"}" | jq -r '.reasons|join(",")')" "mesmo documento"
expect "the company being edited is not its own duplicate" "$(qry sales accounts_match "{\"legal_name\":\"Distribuidora Água Viva $T\",\"exclude_id\":\"$A\"}" | cnt)" "0"
finish
