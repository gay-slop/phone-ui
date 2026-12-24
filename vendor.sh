#!/bin/bash
# Copies the library into an app: ./vendor.sh APP_WEB_FOLDER [INDEX.html]
# The app gets a phone-ui folder with the version it came from. Also checks the app's head tags.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
app=${1:?usage: vendor.sh APP_WEB_FOLDER [INDEX.html]}
index=${2:-$app/index.html}
[ -z "$(git -C "$here" status --porcelain src)" ] || { echo "src has uncommitted changes" >&2; exit 1; }
rm -rf "$app/phone-ui"
mkdir -p "$app/phone-ui"
cp "$here"/src/* "$app/phone-ui/"
printf 'Copied from https://github.com/gay-slop/phone-ui at %s.\nChange it there, not here.\n' \
  "$(git -C "$here" log -1 --format=%h -- src)" > "$app/phone-ui/VERSION.txt"
echo "$app/phone-ui updated"
[ -e "$index" ] || exit 0
missing=0
need() { grep -qE "$1" "$index" || { echo "$index: missing $2" >&2; missing=1; }; }
need 'viewport-fit=cover' 'viewport-fit=cover'
need 'user-scalable=no' 'user-scalable=no'
need 'apple-mobile-web-app-capable" content="yes"' 'apple-mobile-web-app-capable'
need 'apple-mobile-web-app-status-bar-style" content="black"' 'the black status bar style'
need 'name="theme-color"' 'theme-color'
exit $missing
