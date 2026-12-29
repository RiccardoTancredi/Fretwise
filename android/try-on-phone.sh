#!/usr/bin/env bash
# Tries the app on the connected (virtual) phone. Used by GitHub Actions.
#   tests   runs its tests against the site in dist/
#   shrunk  opens the APK people install, which is shrunk (that can break what the tests don't see), on the
#           live site, and presses Sign in
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p phone-pictures
adb shell settings put global hide_error_dialogs 1

if [ "$1" = tests ]; then
  python3 -m http.server 8765 --directory dist >/dev/null 2>&1 & server=$!
  trap 'kill $server' EXIT
  adb reverse tcp:8765 tcp:8765
  adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
  adb install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
  adb shell am instrument -w it.fretwise.app.test/androidx.test.runner.AndroidJUnitRunner | tee result.txt
  adb logcat -d | grep -E "AppTest|AndroidRuntime|chromium.*(ERROR|Uncaught)" | tail -60
  adb pull /sdcard/Android/data/it.fretwise.app/files/pictures/. phone-pictures || true
  grep -q "^OK (" result.txt
else
  # signed with a throwaway key
  keytool -genkeypair -keystore test.keystore -storepass android -alias test -keyalg RSA -keysize 2048 -validity 30 -dname CN=Test
  signer="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)/apksigner"
  "$signer" sign --ks test.keystore --ks-pass pass:android --out shrunk.apk android/app/build/outputs/apk/release/app-release-unsigned.apk
  adb install shrunk.apk
  adb logcat -c
  adb shell am start -W -n it.fretwise.app/.MainActivity
  sleep 20; adb exec-out screencap -p > phone-pictures/shrunk.png
  adb shell input tap 923 230
  sleep 8; adb exec-out screencap -p > phone-pictures/shrunk-sign-in.png
  crash="$(adb logcat -d | grep -A15 "FATAL EXCEPTION" || true)"
  echo "$crash"
  [ -z "$crash" ] && adb shell pidof it.fretwise.app
fi
