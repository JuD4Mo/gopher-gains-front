# What it takes to build the Android app: Node, JDK 17, the Android SDK and
# NDK, and Rust for phones (arm64) and the emulator (x86_64). Used by
# tools/build-apk.sh; a few GB, so it is made once and kept.
FROM node:24-bookworm

ENV DEBIAN_FRONTEND=noninteractive \
    ANDROID_HOME=/opt/android \
    NDK_HOME=/opt/android/ndk/27.0.12077973 \
    PATH=/root/.cargo/bin:$PATH

RUN apt-get update -qq \
 && apt-get install -y -qq --no-install-recommends openjdk-17-jdk-headless unzip file \
 && rm -rf /var/lib/apt/lists/*

RUN curl -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal \
 && rustup target add aarch64-linux-android x86_64-linux-android

RUN mkdir -p $ANDROID_HOME/cmdline-tools && cd /tmp \
 && curl -sSfL -o tools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip \
 && unzip -q tools.zip && mv cmdline-tools $ANDROID_HOME/cmdline-tools/latest && rm tools.zip \
 && (yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses >/dev/null 2>&1 || true) \
 && $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0" "ndk;27.0.12077973" >/dev/null

# The debug key signs APKs for your own phones. Google Play needs a key of your own (see build-apk.sh).
RUN mkdir -p /root/.android && keytool -genkeypair -keystore /root/.android/debug.keystore -storepass android -keypass android \
    -alias androiddebugkey -dname "CN=Android Debug,O=Android,C=US" -keyalg RSA -keysize 2048 -validity 10000 >/dev/null 2>&1

WORKDIR /app
CMD ["sleep", "infinity"]
