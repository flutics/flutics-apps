#!/usr/bin/env bash
# Print the infra plan for a file or directory (exits 0 on drift by design).
set -euo pipefail

path="${1:?usage: plan.sh <file-or-directory>}"

echo "\$ flutics infra plan ${path}"
flutics infra plan "${path}"