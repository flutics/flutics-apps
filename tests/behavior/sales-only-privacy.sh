#!/usr/bin/env bash
# Behavior: a user who is only in the sales group (no sales-manager, finance, production) reads no labor, margin or rates and cannot set targets or commissions.
# alex@acme.test is made sales-only for the run (sales-manager removed if present, restored on exit); needs FLUTICS_PSQL, skipped without it.
source "$(dirname "$0")/lib.sh"
[[ -n ${FLUTICS_PSQL:-} ]] || { echo "skip: FLUTICS_PSQL is not set"; exit 0; }
GQ="from flutics.group_members gm join flutics.groups g on g.id = gm.group_id join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$FLUTICS_WORKSPACE' join flutics.users u on u.id = gm.user_id where u.email = 'alex@acme.test'"
HAD=$($FLUTICS_PSQL -Atc "select count(*) $GQ and g.slug = 'sales-manager'")
restore() {
  [[ $HAD == 0 ]] || $FLUTICS_PSQL -c "insert into flutics.group_members(group_id, user_id) select g.id, u.id from flutics.groups g join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$FLUTICS_WORKSPACE' join flutics.users u on u.email = 'alex@acme.test' where g.slug = 'sales-manager' on conflict do nothing" >/dev/null
}
trap restore EXIT
$FLUTICS_PSQL -c "delete from flutics.group_members gm using flutics.groups g, flutics.users u, flutics.workspaces w where gm.group_id = g.id and gm.user_id = u.id and g.workspace_id = w.id and w.slug = '$FLUTICS_WORKSPACE' and u.email = 'alex@acme.test' and g.slug = 'sales-manager'" >/dev/null
refused() { local label=$1; shift; if "$@" >/dev/null 2>&1; then expect "$label" "accepted" "refused"; else expect "$label" "refused" "refused"; fi; }
RANGE="\"time\":{\"from\":\"$(date +%Y-%m-01)\",\"to\":\"$(date -d "$(date +%Y-%m-01) +1 month" +%F)\",\"grain\":\"month\"}"
# Real ids as admin, so refusals below are about permission and not about unknown rows. Admin must see the hours (control).
OWNER=$(qry sales target_owners | jq -r .id | head -1)
WT=""
for w in $(qry production work_orders_list '{"limit":500}' | jq -r .id); do
  [[ $(qry production work_order_time_list "{\"work_order_id\":\"$w\"}" | wc -l) -gt 0 ]] && { WT=$w; break; }
done
if FLUTICS_EMAIL=alex@acme.test login; then
  export FLUTICS_EMAIL=alex@acme.test
  expect "the form check says no to a sales-only user" "$(qry sales can_set_targets | jq -r .allowed)" "false"
  refused "a sales-only user cannot set a target" act sales save_target "{\"id\":\"$(uuid)\",\"owner\":\"$OWNER\",\"period\":\"$(date +%Y-%m-01)\",\"amount_minor\":1}"
  refused "nor a commission rate" act sales save_commission_rate "{\"id\":\"$(uuid)\",\"owner\":\"$OWNER\",\"rate_bp\":1}"
  out=$("$FLUTICS_CLI" query sales metrics.query --args "{\"metrics\":[\"labor\",\"gross_profit\"],$RANGE}" 2>&1 || true)
  expect "labor and margin metrics are refused" "$([[ $out == *'"rows"'* ]] && echo shown || echo refused)" "refused"
  if [[ -n $WT ]]; then
    expect "no logged hours are readable" "$(qry sales production_time "{\"work_order_id\":\"$WT\"}" | wc -l | tr -d ' ')" "0"
    expect "no raw hours or rates are readable" "$(qry production work_order_time_list "{\"work_order_id\":\"$WT\"}" | wc -l | tr -d ' ')" "0"
  else echo "skip: no work order with logged hours to probe"; fi
  export FLUTICS_EMAIL=admin@acme.test; login
else
  echo "skip: alex@acme.test cannot sign in"
fi
finish
