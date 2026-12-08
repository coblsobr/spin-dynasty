#!/usr/bin/env bash
# Publishes the game to GitHub Pages (branch gh-pages of the "origin" remote):
#   web/ (the game) + get.html (install page) + SpinDynasty.apk + .nojekyll
# Phones running the game (Android app or installed web app) pick the new build up the next time it opens.
#   tools/deploy_web.sh [extra commit message text]     SKIP_APK=1 to reuse dist/SpinDynasty.apk
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
REMOTE="$(git remote get-url origin)"
NOTE="${1:-}"

if [ "${SKIP_APK:-0}" = "1" ] && [ -f dist/SpinDynasty.apk ]; then
  node tools/build_web.mjs >/dev/null
else
  bash tools/build_apk.sh >/dev/null   # also rebuilds web/
fi
BUILD="$(node -e "console.log(require('./web/version.json').build)")"

SITE="$ROOT/build/site"
rm -rf "$SITE"
mkdir -p "$SITE"
cp -r web/. "$SITE/"
rm -f "$SITE/migrate.html"   # Android-only helper, used from the APK's bundled copy
cp tools/site/get.html "$SITE/get.html"
cp dist/SpinDynasty.apk "$SITE/SpinDynasty.apk"
touch "$SITE/.nojekyll"

cd "$SITE"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$ROOT" config user.name || echo deploy)" \
    -c user.email="$(git -C "$ROOT" config user.email || echo deploy@localhost)" \
    commit -q -m "Deploy build $BUILD" ${NOTE:+-m "$NOTE"}
git push -q -f "$REMOTE" gh-pages
echo "✓ deployed build $BUILD to gh-pages"
