#!/usr/bin/env bash
# Behavior: Sales declares its schedules, and the 30-minute refresh of line_facts runs on its own as the finance group (needs core 1.9+ and FLUTICS_PSQL).
source "$(dirname "$0")/lib.sh"
if [[ -z ${FLUTICS_PSQL:-} ]]; then echo "skip: no FLUTICS_PSQL"; exit 0; fi
q() { $FLUTICS_PSQL -At -c "select $1 from flutics.app_schedules s join flutics.apps a on a.id = s.app_id where a.slug = 'sales' and s.name = '$2'"; }
expect "the reminders run on weekdays" "$(q "s.spec->>'cron'" crm_reminders)" "0 10 * * 1-5"
expect "line facts refresh every 30 minutes" "$(q "s.spec->>'every'" refresh_line_facts)" "30m"
$FLUTICS_PSQL -qc "update flutics.app_schedules set last_run_at = now() - interval '2 hours', last_status = '' where name = 'refresh_line_facts' and app_id = (select id from flutics.apps where slug = 'sales')"
status=""
for _ in $(seq 1 90); do status=$(q "s.last_status" refresh_line_facts); [[ $status == ok || $status == error ]] && break; sleep 2; done
expect "an overdue refresh fires by itself and succeeds" "$status" "ok"
expect "the clock restarts from the run" "$(q "(s.last_run_at > now() - interval '5 minutes')" refresh_line_facts)" "t"
finish
