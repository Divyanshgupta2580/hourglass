#!/bin/sh
# Re-takes docs/screenshots/*.png (light and dark) with headless Chrome.
# Needs Google Chrome; run `npm run preview` in another terminal first.
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://localhost:8765}"
OUT="$(dirname "$0")/../docs/screenshots"
PROFILE="$(mktemp -d)"
mkdir -p "$OUT"

shot() { # name width,height path scheme(1 light, 0 dark)
  "$CHROME" --headless=new --user-data-dir="$PROFILE" --hide-scrollbars \
    --force-device-scale-factor=2 --virtual-time-budget=3000 \
    --blink-settings=preferredColorScheme="$4" --window-size="$2" \
    --screenshot="$OUT/$1.png" "$BASE/$3" 2>/dev/null
}

for mode in light:1 dark:0; do
  name=${mode%%:*}; scheme=${mode##*:}
  shot "popup-$name"    500,360  "dev/popup-frame.html?used=720&focus=1&h=272" "$scheme"
  shot "settings-$name" 760,1400 "src/options.html?used=1500&focus=1" "$scheme"
  shot "blocked-$name"  1100,640 "src/blocked.html?used=99999" "$scheme"
done
echo "Screenshots written to docs/screenshots"
