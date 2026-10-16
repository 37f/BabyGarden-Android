#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${BABYGARDEN_ANDROID_JAR:?Set path to Android SDK 35 android.jar}"
: "${BABYGARDEN_BUILD_TOOLS:?Set Android SDK build-tools directory}"
: "${BABYGARDEN_ECJ:?Set path to Eclipse ECJ compiler jar}"
mkdir -p build/classes build/generated build/dex release signing
"$BABYGARDEN_BUILD_TOOLS/aapt2" compile --dir res -o build/resources.zip
"$BABYGARDEN_BUILD_TOOLS/aapt2" link -I "$BABYGARDEN_ANDROID_JAR" --manifest AndroidManifest.xml --java build/generated -A assets -o build/resources.apk build/resources.zip
find src build/generated -name '*.java' -print > build/sources.txt
java -jar "$BABYGARDEN_ECJ" -8 -encoding UTF-8 -proc:none -warn:none -bootclasspath "$BABYGARDEN_ANDROID_JAR" -classpath "$BABYGARDEN_ANDROID_JAR" -d build/classes @build/sources.txt
python3 - <<'PY'
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
with ZipFile('build/classes.jar','w',ZIP_DEFLATED) as z:
    for p in sorted(Path('build/classes').rglob('*.class')): z.write(p,str(p.relative_to('build/classes')))
PY
"$BABYGARDEN_BUILD_TOOLS/d8" --min-api 23 --lib "$BABYGARDEN_ANDROID_JAR" --output build/dex build/classes.jar
cp build/resources.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BABYGARDEN_BUILD_TOOLS/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
if [[ ! -f signing/release.jks ]]; then
    if [[ -f signing/pass.txt ]]; then printf '%s\n' 'Signing key missing while password exists; restore key or use a new signing directory.' >&2; exit 1; fi
    umask 077
    python3 - <<'PY'
import secrets
from pathlib import Path
Path('signing/pass.txt').write_text(secrets.token_hex(24))
PY
    keytool -genkeypair -keystore signing/release.jks -storetype JKS -storepass:file signing/pass.txt -keypass:file signing/pass.txt -alias babygarden -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=BabyGarden Local Release, O=BabyGarden' >build/keygen.log 2>&1
fi
"$BABYGARDEN_BUILD_TOOLS/apksigner" sign --ks signing/release.jks --ks-key-alias babygarden --ks-pass file:signing/pass.txt --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out release/BabyGarden-1.0.0.apk build/aligned.apk
"$BABYGARDEN_BUILD_TOOLS/apksigner" verify --verbose release/BabyGarden-1.0.0.apk
sha256sum release/BabyGarden-1.0.0.apk
