#!/usr/bin/env bash
# Builds a signed, installable APK with the plain Android SDK command-line tools (no Gradle/Google Maven needed).
#   tools/build_apk.sh            -> dist/SpinDynasty.apk
# Env overrides: SDK_BT (build-tools dir), ANDROID_JAR, KEYSTORE, KS_PASS
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK_BT="${SDK_BT:-/usr/lib/android-sdk/build-tools/debian}"
ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
KEYSTORE="${KEYSTORE:-$ROOT/android/spin-dynasty.keystore}"
KS_PASS="${KS_PASS:-spindynasty}"
APP="$ROOT/android/app/src/main"
OUT="$ROOT/build/apk"
DIST="$ROOT/dist"
VERSION_CODE="${VERSION_CODE:-4}"
VERSION_NAME="${VERSION_NAME:-1.2.1}"

rm -rf "$OUT" && mkdir -p "$OUT/res" "$OUT/classes" "$OUT/assets" "$DIST"

echo "› web bundle"
(cd "$ROOT" && node tools/build_web.mjs >/dev/null 2>&1)
cp -r "$ROOT/web/." "$OUT/assets/"

echo "› resources"
# AGP 8 takes the package from build.gradle's namespace; aapt2 needs it in the manifest.
sed 's#<manifest xmlns:android="http://schemas.android.com/apk/res/android">#<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.spindynasty.app">#' \
  "$APP/AndroidManifest.xml" > "$OUT/AndroidManifest.xml"
"$SDK_BT/aapt2" compile --dir "$APP/res" -o "$OUT/res.zip"
"$SDK_BT/aapt2" link -o "$OUT/base.apk" -I "$ANDROID_JAR" \
  --manifest "$OUT/AndroidManifest.xml" -A "$OUT/assets" "$OUT/res.zip" \
  --min-sdk-version 24 --target-sdk-version 35 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  --java "$OUT/gen" --auto-add-overlay

echo "› java"
find "$APP/java" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac --release 8 -nowarn -Xlint:-options -encoding UTF-8 -cp "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt"
"$SDK_BT/dx" --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"

echo "› package"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT" && zip -q -j unsigned.apk classes.dex)
"$SDK_BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "› generating signing key $KEYSTORE"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias spindynasty -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Spin Dynasty, O=Spin Dynasty" >/dev/null 2>&1
fi
"$SDK_BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --ks-key-alias spindynasty \
  --v1-signing-enabled true --v2-signing-enabled true --v4-signing-enabled false \
  --out "$DIST/SpinDynasty.apk" "$OUT/aligned.apk"
"$SDK_BT/apksigner" verify "$DIST/SpinDynasty.apk"
echo "✓ $DIST/SpinDynasty.apk ($(du -h "$DIST/SpinDynasty.apk" | cut -f1))"
