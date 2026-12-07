#!/bin/sh
# Builds the Android app inside Docker, so nothing for Android has to be
# installed here, and leaves a signed APK in dist/gopher-gains.apk.
#
#   sh tools/build-apk.sh
#
# The first run makes the build image (tools/android/Dockerfile: a few GB,
# some 15 minutes). Later runs reuse its container and caches: a few minutes.
#
# Settings, all optional:
#   OUT=path              where the APK goes (default dist/gopher-gains.apk)
#   TARGET=x86_64         for the emulator; aarch64 (the default) is for phones
#   NG_APP_API_URL=...    the servers the app talks to, and the other NG_APP_*
#   NG_APP_KEYCLOAK_URL=...   values of .env; without them it uses .env
#   KEYSTORE=my.jks KEYSTORE_PASS=... KEY_ALIAS=...
#                         sign with your own key. Without it the APK is signed
#                         with a debug key: fine for your phones, not for
#                         Google Play. Keep your key safe: an app signed with
#                         it can only be updated with the same key.
#   DOCKER=docker.exe     from WSL
set -e
cd "$(dirname "$0")/.."

DOCKER=${DOCKER:-docker}
IMAGE=gopher-gains-android
BOX=${BOX:-gopher-gains-android}
OUT=${OUT:-dist/gopher-gains.apk}
TARGET=${TARGET:-aarch64}

if ! $DOCKER container inspect "$BOX" >/dev/null 2>&1; then
  if ! $DOCKER image inspect "$IMAGE" >/dev/null 2>&1; then
    echo "Making the build image (once)..."
    $DOCKER build -t "$IMAGE" tools/android
  fi
  $DOCKER run -d --name "$BOX" "$IMAGE" >/dev/null
fi
$DOCKER start "$BOX" >/dev/null

echo "Copying the project..."
# Only what the build reads; the container keeps node_modules and Rust's cache.
$DOCKER exec "$BOX" sh -c 'mkdir -p /app && cd /app && rm -rf src tools public'
tar --exclude=node_modules --exclude=dist --exclude=.angular --exclude=.git \
    --exclude=src-tauri/target --exclude=src-tauri/gen/android/app/build \
    -cf - . | $DOCKER exec -i "$BOX" sh -c 'cd /app && tar -xmf - 2>/dev/null'

# NG_APP_* values set here win over .env.
ENVS=$(env | grep '^NG_APP_' | sed 's/^/-e /' | tr '\n' ' ') || true

echo "Building for $TARGET..."
$DOCKER exec $ENVS -e TARGET="$TARGET" "$BOX" bash -c '
  set -e
  . $HOME/.cargo/env 2>/dev/null || true
  export ANDROID_HOME=${ANDROID_HOME:-/opt/android} NDK_HOME=${NDK_HOME:-/opt/android/ndk/27.0.12077973}
  cd /app
  # Dependencies again only when the lock changed.
  if ! sha256sum -c --status .lock.sha 2>/dev/null; then npm ci --silent; sha256sum package-lock.json > .lock.sha; fi
  npx tauri android build --apk --target "$TARGET" > /tmp/build.log 2>&1 || { tail -30 /tmp/build.log; exit 1; }
  B=$ANDROID_HOME/build-tools/34.0.0
  $B/zipalign -f -p 4 src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk /tmp/aligned.apk'

if [ -n "$KEYSTORE" ]; then
  $DOCKER exec -i "$BOX" sh -c 'cat > /tmp/release.jks' < "$KEYSTORE"
  $DOCKER exec -e P="$KEYSTORE_PASS" -e A="$KEY_ALIAS" "$BOX" sh -c \
    '/opt/android/build-tools/34.0.0/apksigner sign --ks /tmp/release.jks --ks-pass env:P ${A:+--ks-key-alias "$A"} --out /tmp/gopher-gains.apk /tmp/aligned.apk; rm -f /tmp/release.jks'
else
  $DOCKER exec "$BOX" sh -c \
    '/opt/android/build-tools/34.0.0/apksigner sign --ks $HOME/.android/debug.keystore --ks-pass pass:android --key-pass pass:android --out /tmp/gopher-gains.apk /tmp/aligned.apk'
fi

mkdir -p "$(dirname "$OUT")"
$DOCKER exec "$BOX" cat /tmp/gopher-gains.apk > "$OUT"
$DOCKER stop "$BOX" >/dev/null
echo "wrote $OUT ($(du -h "$OUT" | cut -f1))"
