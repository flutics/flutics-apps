# Shared helpers for behavior tests that run against a local Flutics server.
# Needs: FLUTICS_CLI (path), FLUTICS_URL, FLUTICS_EMAIL, FLUTICS_PASSWORD_FILE (file holding the password), jq.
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
finish() { [[ $FAILS -eq 0 ]] && echo "all passed" || { echo "$FAILS failed"; exit 1; }; }
