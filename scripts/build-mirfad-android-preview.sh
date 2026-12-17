#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/dist/android}"
mkdir -p "$out"; out="$(cd "$out" && pwd)"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
test -d "$sdk" || { echo "Android SDK missing" >&2; exit 1; }
tools="${MIRFAD_ANDROID_BUILD_TOOLS:-}"
if [ -z "$tools" ]; then tools="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"; fi
android_jar="${MIRFAD_ANDROID_JAR:-$sdk/platforms/android-36/android.jar}"
test -f "$android_jar"; test -x "$tools/apksigner"
build="$(mktemp -d)"; trap 'rm -rf -- "$build"' EXIT
mkdir -p "$build/classes" "$build/test" "$build/dex" "$build/res/drawable-nodpi"
cp "$root/clients/mobile/assets/mirfad.png" "$build/res/drawable-nodpi/mirfad.png"
if [ -n "${MIRFAD_QR_JAR:-}" ]; then cp "$MIRFAD_QR_JAR" "$build/zxing.jar"
else curl --fail --silent --show-error --location --retry 2 --max-time 60 https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.4/core-3.5.4.jar -o "$build/zxing.jar"; fi
printf '71de5d89341b5fcf5dd89da7f44e84d825d0e084cdf3ec77c9abe26b0f0ceb13  %s\n' "$build/zxing.jar" | sha256sum -c -
javac --release 8 -classpath "$android_jar:$build/zxing.jar" -d "$build/classes" "$root/clients/android-preview/src/MainActivity.java"
javac --release 8 -classpath "$android_jar:$build/zxing.jar:$build/classes" -d "$build/test" "$root/clients/android-preview/src/MirfadAndroidRouteTest.java"
java -classpath "$android_jar:$build/zxing.jar:$build/classes:$build/test" me.mirfad.mobile.preview.MirfadAndroidRouteTest
jar cf "$build/app-classes.jar" -C "$build/classes" .
"$tools/d8" --release --min-api 24 --lib "$android_jar" --output "$build/dex" "$build/app-classes.jar" "$build/zxing.jar"
"$tools/aapt2" compile --dir "$build/res" -o "$build/res.zip"
"$tools/aapt2" link -I "$android_jar" --manifest "$root/clients/android-preview/AndroidManifest.xml" --min-sdk-version 24 --target-sdk-version 36 --version-code 1 --version-name 0.1.0 -o "$build/raw.apk" "$build/res.zip"
python3 - "$build" <<'PY'
import pathlib,sys,zipfile
p=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(p/'raw.apk','a',zipfile.ZIP_DEFLATED) as file:
    file.write(p/'dex/classes.dex','classes.dex')
PY
"$tools/zipalign" -f 4 "$build/raw.apk" "$build/aligned.apk"
if [ -z "${MIRFAD_PREVIEW_KEYSTORE:-}" ]; then
  MIRFAD_PREVIEW_KEYSTORE="$build/key.p12"
  export MIRFAD_PREVIEW_KEY_PASSWORD="$(openssl rand -hex 24)"
  keytool -genkeypair -alias mirfad-preview -storetype PKCS12 -keystore "$MIRFAD_PREVIEW_KEYSTORE" -storepass:env MIRFAD_PREVIEW_KEY_PASSWORD -keypass:env MIRFAD_PREVIEW_KEY_PASSWORD -keyalg RSA -keysize 3072 -validity 30 -dname 'CN=MIRFAD Build Preview'
fi
: "${MIRFAD_PREVIEW_KEY_PASSWORD:?Preview signing password is required}"
apk="$out/mirfad-android-preview.apk"
"$tools/apksigner" sign --ks "$MIRFAD_PREVIEW_KEYSTORE" --ks-type PKCS12 --ks-key-alias mirfad-preview --ks-pass env:MIRFAD_PREVIEW_KEY_PASSWORD --out "$apk" "$build/aligned.apk"
"$tools/apksigner" verify --verbose "$apk"
(cd "$out"; sha256sum mirfad-android-preview.apk > SHA256SUMS)

