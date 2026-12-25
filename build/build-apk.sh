#!/usr/bin/env bash
# يبني ويوقّع APK لتطبيق Tartil (TWA) — بيتشغّل من GitHub Actions، وكل تعديل عليه بيعمل build لوحده.
set -uo pipefail

echo "== java =="; java -version 2>&1 | head -2
echo "== bubblewrap =="; bubblewrap --version || true

# نتخلص من مسارات SDK بتاعة الـrunner عشان bubblewrap يستخدم SDK بتاعه من غير تعارض
unset ANDROID_SDK_ROOT || true
unset ANDROID_HOME || true

export BUBBLEWRAP_KEYSTORE_PASSWORD="${BUBBLEWRAP_KEYSTORE_PASSWORD:-tartil-build}"
export BUBBLEWRAP_KEY_PASSWORD="${BUBBLEWRAP_KEY_PASSWORD:-tartil-build}"

# yes | ... لازم من غير pipefail، لأن yes بيقفل بـSIGPIPE بعد ما bubblewrap يخلص
set +o pipefail
yes | bubblewrap build --skipPwaValidation
RC=$?
set -o pipefail

echo "== exit code: $RC =="
echo "== apk files =="
find . -name "*.apk" -exec ls -l {} \; || true

if [ "$RC" -ne 0 ]; then
  echo "bubblewrap build failed with $RC"
  exit "$RC"
fi

APK="$(find . -name '*.apk' -size +100k | head -1)"
if [ -z "$APK" ]; then
  echo "no apk produced"
  exit 1
fi
mkdir -p out
cp "$APK" out/tartil.apk
echo "== final =="
ls -l out/tartil.apk

# trigger: 2026-12-25T06:42:06Z
