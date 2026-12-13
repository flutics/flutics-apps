#!/usr/bin/env bash
# Declares the PDF documents of an app on a Flutics server (core has no manifest key for them yet).
# Usage: scripts/declare-documents.sh <app> <workspace> <document-id> <query-id> <filename>
# Reads apps/<app>/documents/<document-id>.html. Needs FLUTICS_URL, FLUTICS_EMAIL and FLUTICS_PASSWORD_FILE of
# a user who may update the app; re-running replaces the document.
set -euo pipefail
app=$1 ws=$2 doc=$3 query=$4 filename=$5
root="$(cd "$(dirname "$0")/.." && pwd)"
jar=$(mktemp); trap 'rm -f "$jar"' EXIT
csrf=$(jq -n --arg e "$FLUTICS_EMAIL" --rawfile p "$FLUTICS_PASSWORD_FILE" '{email:$e,password:($p|rtrimstr("\n"))}' \
  | curl -sf -c "$jar" -H 'Content-Type: application/json' -d @- "$FLUTICS_URL/api/v1/auth/login" | jq -r .csrf_token)
jq -n --rawfile t "$root/apps/$app/documents/$doc.html" --arg q "$query" --arg f "$filename" '{template:$t,query:$q,filename:$f}' \
  | curl -sf -b "$jar" -X PUT -H "X-CSRF-Token: $csrf" -H 'Content-Type: application/json' -d @- \
    "$FLUTICS_URL/api/v1/w/$ws/apps/$app/documents/$doc" >/dev/null
echo "declared $app/$doc"
