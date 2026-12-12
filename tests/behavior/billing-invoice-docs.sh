#!/usr/bin/env bash
# Behavior: company data and Pix key feed the printable invoice, the boleto line is recorded by hand,
# overdue installments are listed for dunning and marked by the daily schedule.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
OLD=$(qry billing get_settings | jq -c '{tax_id,legal_name,trade_name,address_line,city,state,zip,phone,email,pix_key}')
restore_settings() { act billing save_settings "$(jq -cn --argjson old "$OLD" '{singleton:"main"} + $old')" >/dev/null 2>&1 || true; }
trap restore_settings EXIT

echo "== company data and Pix key come from settings"
act billing save_settings "{\"singleton\":\"main\",\"tax_id\":\"11.222.333/0001-44\",\"legal_name\":\"Lumina Teste $T\",\"trade_name\":\"Lumina $T\",\"address_line\":\"Rua Teste, 10\",\"city\":\"Sao Paulo\",\"state\":\"SP\",\"zip\":\"01000-000\",\"phone\":\"+55 11 90000-0001\",\"email\":\"financeiro$T@example.test\",\"pix_key\":\"pix$T@example.test\"}" >/dev/null
S=$(qry billing get_settings | jq -r '"\(.pix_key)/\(.tax_id)/\(.city)/\(.address_line)"')
expect "settings keep the Pix key and invoice data" "$S" "pix$T@example.test/11.222.333/0001-44/Sao Paulo/Rua Teste, 10"

echo "== an overdue installment shows its open balance for dunning"
CL=$(uuid)
act billing save_client "{\"id\":\"$CL\",\"legal_name\":\"Cliente Cobranca $T\",\"email\":\"cob$T@example.test\",\"phone\":\"+55 11 98888-2100\"}" >/dev/null
act billing invoice_from_order "{\"client_id\":\"$CL\",\"order_number\":\"DOC-$T\",\"lines\":[{\"qty\":1,\"unit_price_minor\":100000,\"description\":\"Servico\",\"line_no\":1}],\"installments\":[{\"due_date\":\"2020-01-10\",\"amount_minor\":60000},{\"due_date\":\"2099-01-10\",\"amount_minor\":40000}]}" >/dev/null
INV=$(qry billing invoices_list "{\"q\":\"DOC-$T\"}" | jq -r .id | head -1)
open() { qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r '[.open_minor]|join("/")'; }
expect "both installments start fully open" "$(open)" "60000/40000"
act billing record_payment "{\"invoice_id\":\"$INV\",\"amount_minor\":10000}" >/dev/null
expect "a partial payment lowers the oldest installment" "$(open)" "50000/40000"
DUN=$(qry billing dunning_overdue | jq -r "select(.invoice_id==\"$INV\")|\"\(.seq)/\(.amount_minor)/\(.email)\"" | head -1)
expect "the overdue list carries amount and e-mail" "$DUN" "1/50000/cob$T@example.test"

echo "== the boleto line is recorded by hand"
LINE="00190.00009 01234.567890 12345.678901 2 12340000050000"
act billing set_invoice_payment_details "{\"invoice_id\":\"$INV\",\"boleto_linha_digitavel\":\"$LINE\"}" >/dev/null
expect "the invoice keeps the typed boleto line" "$(qry billing invoice_detail "{\"invoice_id\":\"$INV\"}" | jq -r .boleto_linha_digitavel)" "$LINE"

echo "== the daily sweep marks past-due open installments"
act billing mark_overdue '{}' >/dev/null
st() { qry billing installments_list "{\"invoice_id\":\"$INV\"}" | jq -r '[.status]|join("/")'; }
expect "only the past-due installment becomes overdue" "$(st)" "overdue/open"

echo "== the reminder e-mail is queued for the client"
ensure_email_from
if act billing send_dunning_email "{\"client_id\":\"$CL\",\"client_name\":\"Cliente Cobranca $T\",\"total\":\"R\$ 500,00\",\"count\":1}" >/dev/null 2>&1; then
  expect "dunning e-mail accepted" "accepted" "accepted"
  if [[ -n ${FLUTICS_PSQL:-} ]]; then
    expect "the e-mail is queued to the client" "$($FLUTICS_PSQL -At -c "select count(*) from flutics.email_outbox where app_slug='billing' and to_addrs @> ARRAY['cob$T@example.test']::text[] and subject like 'Parcelas em atraso%'")" "1"
  fi
else
  expect "dunning e-mail accepted" "refused" "accepted"
fi

if [[ -n ${FLUTICS_PSQL:-} ]]; then
  q() { $FLUTICS_PSQL -At -c "select $1 from flutics.app_schedules s join flutics.apps a on a.id = s.app_id where a.slug = 'billing' and s.name = 'billing_overdue'"; }
  expect "the overdue sweep runs daily" "$(q "s.spec->>'cron'")" "15 6 * * *"
fi

finish
