#!/usr/bin/env bash
# Runs the app's tests on the connected (virtual) phone, against the site in dist/. Used by GitHub Actions.
set -uo pipefail
cd "$(dirname "$0")/.."
python3 -m http.server 8765 --directory dist >/dev/null 2>&1 & server=$!
trap 'kill $server' EXIT
adb reverse tcp:8765 tcp:8765
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w it.fretwise.app.test/androidx.test.runner.AndroidJUnitRunner | tee result.txt
adb shell dumpsys webviewupdate | grep -i "current webview" || true
adb logcat -d | grep -E "AppTest|AndroidRuntime|chromium.*(ERROR|Uncaught)" | tail -60
adb pull /sdcard/Android/data/it.fretwise.app/files/pictures phone-pictures || true
grep -q "^OK (" result.txt
