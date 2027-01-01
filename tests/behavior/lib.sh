# Shared helpers for behavior tests that run against a local Flutics server.
# Needs: FLUTICS_CLI (path), FLUTICS_URL, FLUTICS_EMAIL, FLUTICS_PASSWORD_FILE (file holding the password), jq. Optional: FLUTICS_PSQL (a psql command for the test database) enables the lock-based race checks.
# Skips (exit 0) when the server is not reachable, like the other local checks.
: "${FLUTICS_CLI:=flutics}" "${FLUTICS_URL:=http://127.0.0.1:28080}" "${FLUTICS_EMAIL:=admin@acme.test}"
export FLUTICS_WORKSPACE="${FLUTICS_WORKSPACE:-acme-ops}"
FAILS=0
set -o pipefail
if ! curl -sf -m3 "$FLUTICS_URL/readyz" >/dev/null; then echo "skip: no server at $FLUTICS_URL"; exit 0; fi
login() { "$FLUTICS_CLI" login --url "$FLUTICS_URL" --email "$FLUTICS_EMAIL" --password-stdin < "$FLUTICS_PASSWORD_FILE" >/dev/null 2>&1; }
login || { echo "FAIL: login"; exit 1; }
# Session tokens last minutes: retry once after a fresh login.
run() { local out; out=$("$FLUTICS_CLI" "$@" 2>&1) || { if [[ $out == *"expired token"* ]]; then login; out=$("$FLUTICS_CLI" "$@" 2>&1) || { echo "$out" >&2; return 1; }; else echo "$out" >&2; return 1; fi; }; echo "$out"; }
act() { run action "$1" "$2" --args "$3" | jq -c '.rows[0] // .'; }
qry() { run query "$1" "$2" --args "${3:-{\}}" | jq -c '.rows[]'; }
uuid() { cat /proc/sys/kernel/random/uuid; }
expect() { # expect <label> <actual> <expected>
  if [[ "$2" == "$3" ]]; then echo "ok   $1"; else echo "FAIL $1: got '$2', want '$3'"; FAILS=$((FAILS+1)); fi
}
# A fresh workspace has no demo data: load it once, the scripts use its locations and catalog.
if [[ -n ${FLUTICS_PSQL:-} && -z $(qry inventory locations_list 2>/dev/null) ]]; then
  for a in inventory/seed_sample_data sales/seed_sample_data billing/seed_sample production/seed_demo shipping/seed_demo marketing/seed_demo; do act "${a%/*}" "${a#*/}" '{}' >/dev/null 2>&1 || true; done
fi
# receive_draft_line only accepts sent or partially_received POs (#183).
prep_draft_receive() {
  local draft_id=$1
  act inventory approve_purchase_draft "{\"draft_id\":\"$draft_id\"}" >/dev/null
  act inventory mark_purchase_draft_ordered "{\"draft_id\":\"$draft_id\"}" >/dev/null
}
finish() { [[ $FAILS -eq 0 ]] && echo "all passed" || { echo "$FAILS failed"; exit 1; }; }
# Sending a purchase draft needs a workspace from address. The email API takes a browser session (cookie + CSRF), not the CLI token.
# Fills the address only when it is empty, so a configured server is left alone.
ensure_email_from() {
  local jar csrf cur; jar=$(mktemp)
  csrf=$(jq -n --arg e "$FLUTICS_EMAIL" --rawfile p "$FLUTICS_PASSWORD_FILE" '{email:$e,password:($p|rtrimstr("\n"))}' | curl -sf -c "$jar" -H 'Content-Type: application/json' -d @- "$FLUTICS_URL/api/v1/auth/login" | jq -r .csrf_token)
  cur=$(curl -sf -b "$jar" "$FLUTICS_URL/api/v1/workspaces/$FLUTICS_WORKSPACE/email")
  [[ -n $csrf && -n $cur ]] || { echo "FAIL: could not read the workspace email settings"; FAILS=$((FAILS+1)); rm -f "$jar"; return; }
  if [[ $(jq -r .from_address <<<"$cur") == "" ]]; then
    jq '.from_address="noreply@behavior.test" | .allowed_from //= []' <<<"$cur" | curl -sf -b "$jar" -X PUT -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' -d @- "$FLUTICS_URL/api/v1/workspaces/$FLUTICS_WORKSPACE/email" >/dev/null || { echo "FAIL: could not set the workspace from address"; FAILS=$((FAILS+1)); }
  fi
  rm -f "$jar"
}
# Core PDF documents and the e-mail outbox need a browser session (cookie + CSRF), not the CLI token.
# web_login <jar>: logs in, stores the cookie in <jar> and prints the CSRF token.
web_login() { jq -n --arg e "$FLUTICS_EMAIL" --rawfile p "$FLUTICS_PASSWORD_FILE" '{email:$e,password:($p|rtrimstr("\n"))}' | curl -sf -c "$1" -H 'Content-Type: application/json' -d @- "$FLUTICS_URL/api/v1/auth/login" | jq -r .csrf_token; }
# render_pdf <app> <document> <record id>: renders the declared document as the signed-in user and prints its first bytes.
render_pdf() {
  local jar csrf url; jar=$(mktemp); csrf=$(web_login "$jar")
  url=$(curl -sf -b "$jar" -X POST -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' -d "{\"args\":{\"id\":\"$3\"}}" "$FLUTICS_URL/api/v1/w/$FLUTICS_WORKSPACE/apps/$1/documents/$2/render" | jq -r .url)
  [[ -n $url && $url != null ]] && curl -sf -b "$jar" "$url" | head -c 8
  rm -f "$jar"
}
# outbox_subject <recipient>: subject of the newest e-mail queued for that address.
outbox_subject() {
  local jar; jar=$(mktemp); web_login "$jar" >/dev/null
  curl -sf -b "$jar" "$FLUTICS_URL/api/v1/workspaces/$FLUTICS_WORKSPACE/email/outbox?limit=200" | jq -r --arg to "$1" '[.items[]|select(.to_addrs|index($to))][0].subject // empty'
  rm -f "$jar"
}
