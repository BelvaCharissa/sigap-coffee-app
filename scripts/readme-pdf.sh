#!/usr/bin/env sh
# Membuat docs/README.pdf dari README.md memakai Microsoft Edge / Chrome headless.
set -e
cd "$(dirname "$0")/.."
node scripts/md2html.js README.md docs/README.html "SIGAP README"
BROWSER="${BROWSER:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
"$BROWSER" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$(pwd)/docs/README.pdf" "file:///$(pwd)/docs/README.html"
rm docs/README.html
echo "docs/README.pdf diperbarui"
