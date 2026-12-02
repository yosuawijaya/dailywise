#!/usr/bin/env bash
# Create a portable ZIP of the project for transfer to another computer.
# Includes tracked + untracked files that are not gitignored (so node_modules, .next,
# .env*, build caches are excluded) — this keeps AGENTS.md, docs/ and .agents/skills/.
# Usage: bash scripts/make-migration-zip.sh [output-path]
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
out="${1:-../dailywise-$(date +%Y%m%d-%H%M).zip}"

git ls-files --cached --others --exclude-standard -z \
  | xargs -0 -I{} sh -c 'test -e "{}" && printf "%s\n" "{}"' \
  | grep -v -E '(^|/)\.env|\.pem$|\.zip$' \
  | zip -q "$out" -@

echo "Created $out"
unzip -l "$out" | tail -1
echo "On the new machine: unzip, then run 'npm ci' (never copy node_modules)."
