#!/bin/zsh
# Open the local extension in Chrome for Testing with a fresh, disposable profile.
set -eu
extension_dir="${0:A:h}/extension"
candidates=("$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac-*/"Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"(N.om))
browser="${CHROME_BIN:-${candidates[1]:-}}"
if [[ ! -x "$browser" ]]; then
  echo "Set CHROME_BIN to the Chrome for Testing executable." >&2
  exit 1
fi
profile=$(mktemp -d "${TMPDIR:-/tmp}/salary-island-preview.XXXXXXXX")
echo "Chrome for Testing profile: $profile"
exec "$browser" --user-data-dir="$profile" --no-first-run --no-default-browser-check --disable-sync \
  --disable-extensions-except="$extension_dir" --load-extension="$extension_dir" chrome://extensions/
