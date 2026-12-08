#!/bin/sh
# Rebuild the fictional example and regenerate the README screenshots with headless Chrome.
# Usage: tools/screenshots.sh   (macOS path to Chrome by default; set CHROME=/path/to/chrome elsewhere)
# Notes: headless Chrome has a minimum window width of about 500 px, so the phone shot is 500 wide.
#        --force-prefers-reduced-motion gives settled frames (no letters caught mid-flip).
set -eu
ROOT=$(cd "$(dirname "$0")/.." && pwd)
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
OUT=${OUT:-"$ROOT/docs/screenshots"}
TMP=$(mktemp -d)
python3 "$ROOT/plugins/careertower/skills/careertower/scripts/build_portal.py" "$ROOT/examples/ana" --today 2026-12-02 >/dev/null
PAGE="$ROOT/examples/ana/portal.html"

# Departures view: only the board, with the job drawer open on a job that has a cover letter.
python3 - "$PAGE" "$TMP/board.html" <<'PY'
import sys, pathlib
s = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
inject = ("<style>.topbar,#sky,#ticket,#gauges,#passport,#scan,#documents,#notes,.foot{display:none!important}"
          ".field{display:block!important}</style>"
          "<script>document.querySelector('[data-f=all]').click();"
          "document.querySelector('.row[data-id=\"tidewell-pay-senior-product-designer\"]').click();scrollTo(0,0)</script>")
pathlib.Path(sys.argv[2]).write_text(s.replace("</body>", inject + "</body>", 1), encoding="utf-8")
PY

shot() { # name size extra-flags url
  "$CHROME" --headless=new --disable-gpu --no-first-run --user-data-dir="$TMP/p$1" --hide-scrollbars \
    --force-prefers-reduced-motion $3 --window-size="$2" --virtual-time-budget=4000 --screenshot="$OUT/$1" "$4" >/dev/null 2>&1
}
mkdir -p "$OUT"
shot hero.png 1440,1000 --force-dark-mode "file://$PAGE"
shot day.png 1440,1000 --blink-settings=preferredColorScheme=1 "file://$PAGE"
shot departures.png 1440,1250 --force-dark-mode "file://$TMP/board.html"
shot phone.png 500,1080 --force-dark-mode "file://$PAGE"
rm -rf "$TMP"
echo "screenshots written to $OUT"
