#!/usr/bin/env bash
# 本地生成 Android 安装包（Release，未配置签名时自动回退 debug keystore）。
# 用法：
#   scripts/build-android-local.sh            # 默认只编 arm64-v8a
#   ABIS=arm64-v8a,x86_64 scripts/build-android-local.sh
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"

fail() {
  echo "[build-android] $1" >&2
  exit 1
}

command -v node >/dev/null || fail "缺少 Node.js（要求 >= 22）"
command -v yarn >/dev/null || fail "缺少 yarn"
java -version 2>&1 | grep -q '"17' ||
  fail "需要 JDK 17（当前 JAVA_HOME=$JAVA_HOME），AGP 不支持其他版本"

[ -n "${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}" ] ||
  fail "未设置 ANDROID_HOME / ANDROID_SDK_ROOT"

SDK=${ANDROID_HOME:-$ANDROID_SDK_ROOT}
[ -d "$SDK/platforms/android-36" ] ||
  fail "缺少 Android SDK Platform 36，请执行：sdkmanager 'platforms;android-36'"
[ -d "$SDK/ndk/27.3.13750724" ] ||
  fail "缺少 NDK 27.3.13750724，请执行：sdkmanager 'ndk;27.3.13750724'"
[ -d "$SDK/build-tools/36.0.0" ] ||
  fail "缺少 Build-Tools 36.0.0，请执行：sdkmanager 'build-tools;36.0.0'"
[ -d "$SDK/cmake/3.22.1" ] ||
  fail "缺少 CMake 3.22.1，请执行：sdkmanager 'cmake;3.22.1'"

[ -d node_modules ] || fail "缺少 node_modules，请先执行 yarn install"
[ -d node_modules/llama.rn/android/src/main/jniLibs/arm64-v8a ] ||
  fail "llama.rn 原生库缺失，请重新执行 yarn install（postinstall 会下载 JNI 库）"

[ -f .env ] || { cp .env.example .env; echo "[build-android] 已从 .env.example 生成 .env，请按需填写"; }
[ -f android/app/google-services.json ] ||
  fail "缺少 android/app/google-services.json（Firebase 配置，需从 Firebase 控制台下载）"

ABIS=${ABIS:-arm64-v8a}
echo "[build-android] 构建 ABI: $ABIS"

cd android
./gradlew clean assembleProdRelease -PreactNativeArchitectures="$ABIS"

APK_DIR="$ROOT/android/app/build/outputs/apk/prod/release"
echo "[build-android] 产物目录: $APK_DIR"
ls -1 "$APK_DIR"/*.apk 2>/dev/null || fail "未找到 APK，请检查上方 Gradle 日志"
