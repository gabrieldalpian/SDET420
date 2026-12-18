#!/bin/bash
# Deploys cloud/ (and the admin panel with --admin) to the Back4App app linked in deploy/.
# First time: see "Deploy to Back4App" in README.md.
set -euo pipefail
cd "$(dirname "$0")/.."
unset NODE_TLS_REJECT_UNAUTHORIZED
B4A="${B4A:-$(command -v b4a || echo "$HOME/.local/bin/b4a")}"
[ -x "$B4A" ] || { echo "Back4App CLI not found. Install it: curl https://raw.githubusercontent.com/back4app/parse-cli/back4app/installer.sh | sudo /bin/bash"; exit 1; }
ls -a deploy/.parse.* >/dev/null 2>&1 || [ -f deploy/config/global.json ] || { echo "deploy/ is not linked to an app yet. Run: \"$B4A\" new --loc deploy"; exit 1; }
mkdir -p deploy/cloud deploy/public
rsync -a --delete cloud/ deploy/cloud/
if [ "${1:-}" = "--admin" ]; then
  grep -v '^#' admin/.env | grep -qi master && { echo "admin/.env mentions a master key. Remove it first: that file ends up in the browser."; exit 1; }
  npm --prefix admin run build
  rsync -a --delete admin/dist/ deploy/public/
fi
cd deploy && "$B4A" deploy
