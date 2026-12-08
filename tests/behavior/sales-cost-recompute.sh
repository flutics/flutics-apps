#!/usr/bin/env bash
# Behavior: finance enters fixed costs per month and re-spreads CAC and costs for any past month (not only the current and previous one);
# operating_profit = contribution - machine - fixed - overhead and is certified (no longer draft).
# Run after publishing apps/marketing, shipping, inventory, production and sales to the local server.
# Optional: FLUTICS_LIMITED_EMAIL (a user without finance) checks that recomputing is refused for them.
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
MONTH=$(date +%Y-%m-01)
NEXT=$(date -d "$MONTH +1 month" +%F)
OLD=$(date -d "$MONTH -7 month" +%F)   # well outside the schedule's current and previous month

# Fixed costs are entered per month and category, and read back for that month only
FC=$(uuid)
act sales save_fixed_cost "{\"id\":\"$FC\",\"period\":\"$OLD\",\"kind\":\"fixed\",\"label\":\"Aluguel $T\",\"amount_minor\":123400}" >/dev/null
expect "the cost shows in its month" "$(qry sales fixed_costs_month "{\"period\":\"$OLD\"}" | jq -r "select(.id==\"$FC\")|\"\(.kind),\(.label),\(.amount_minor)\"")" "fixed,Aluguel $T,123400"
expect "and not in the next month" "$(qry sales fixed_costs_month "{\"period\":\"$(date -d "$OLD +1 month" +%F)\"}" | jq -r "select(.id==\"$FC\")|.id" | wc -l | tr -d ' ')" "0"
expect "finance may manage costs" "$(qry sales can_manage_costs | jq -r .allowed)" "true"

# A past month can be recomputed on demand: the run is accepted and records itself (a month without revenue says so)
OUT=$(act sales metrics.cost_run "{\"period\":\"$OLD\",\"rule\":\"fixed_by_revenue\"}")
expect "recompute of a month 7 months back is accepted" "$(jq -r '.rule' <<<"$OUT")" "fixed_by_revenue"
expect "the month is not the current or previous one" "$([[ $OLD < $(date -d "$MONTH -1 month" +%F) ]] && echo yes)" "yes"
expect "repeating it is harmless" "$(act sales metrics.cost_run "{\"period\":\"$OLD\",\"rule\":\"fixed_by_revenue\"}" | jq -r .rule)" "fixed_by_revenue"
expect "a day other than the 1st is refused" "$(act sales metrics.cost_run "{\"period\":\"$(date -d "$OLD +4 days" +%F)\"}" >/dev/null 2>&1 && echo accepted || echo refused)" "refused"

# operating_profit is certified and equals contribution - machine - fixed - overhead for the month
for r in cac_by_revenue fixed_by_revenue overhead_by_revenue; do act sales metrics.cost_run "{\"period\":\"$MONTH\",\"rule\":\"$r\"}" >/dev/null; done
Q="{\"metrics\":[\"contribution_profit\",\"machine_costs\",\"fixed_costs\",\"overhead_costs\",\"operating_profit\"],\"time\":{\"from\":\"$MONTH\",\"to\":\"$NEXT\",\"grain\":\"month\"}}"
OP=$(run query sales metrics.query --args "$Q")
n() { jq -r "[.rows[]|(.$1 // 0)|tonumber]|add // 0" <<<"$OP"; }
expect "operating profit = contribution - machine - fixed - overhead" "$(( $(n contribution_profit) - $(n machine_costs) - $(n fixed_costs) - $(n overhead_costs) == $(n operating_profit) ? 1 : 0 ))" "1"
expect "operating_profit is a column of the answer" "$(jq -r '.columns|index("operating_profit")!=null' <<<"$OP")" "true"

act sales save_fixed_cost "{\"id\":\"$FC\",\"period\":\"$OLD\",\"kind\":\"fixed\",\"label\":\"Aluguel $T\",\"amount_minor\":0}" >/dev/null   # leave the month neutral
if [[ -n "${FLUTICS_LIMITED_EMAIL:-}" ]]; then
  export FLUTICS_CONFIG_DIR=$(mktemp -d)
  "$FLUTICS_CLI" login --url "$FLUTICS_URL" --email "$FLUTICS_LIMITED_EMAIL" --password-stdin < "$FLUTICS_PASSWORD_FILE" >/dev/null 2>&1
  expect "a non-finance user cannot recompute" "$("$FLUTICS_CLI" action sales metrics.cost_run --args "{\"period\":\"$OLD\"}" >/dev/null 2>&1 && echo accepted || echo refused)" "refused"
  expect "nor enter a fixed cost" "$("$FLUTICS_CLI" action sales save_fixed_cost --args "{\"id\":\"$(uuid)\",\"period\":\"$OLD\",\"kind\":\"fixed\",\"amount_minor\":1}" >/dev/null 2>&1 && echo accepted || echo refused)" "refused"
  rm -rf "$FLUTICS_CONFIG_DIR"
fi
finish
