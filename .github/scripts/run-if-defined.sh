#!/usr/bin/env bash
# Lance "npm run <script>" si le script existe dans package.json, sinon le signale.
set -euo pipefail
script="$1"
if node -e "process.exit(require('./package.json').scripts?.['$script'] ? 0 : 1)"; then
  npm run "$script"
else
  echo "Script npm \"$script\" pas encore défini : étape ignorée."
  echo "- \`$script\` : pas encore défini" >> "$GITHUB_STEP_SUMMARY"
fi
