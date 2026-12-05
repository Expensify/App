#!/bin/bash
# Capture timings from an unsigned iOS AdHoc build with empty DerivedData.
set -euo pipefail

APP_ROOT="$PWD"
export IS_HYBRID_APP=true RCT_NO_LAUNCH_PACKAGER=1 SENTRY_DISABLE_AUTO_UPLOAD=true
export NATIVE_BENCH_TRACE="$RUNNER_TEMP/native-build-benchmark"
export NATIVE_BENCH_HERMES="$APP_ROOT/node_modules/hermes-compiler/hermesc/osx-bin/hermesc"
export ENVFILE="$APP_ROOT/Mobile-Expensify/.env.adhoc.hybridapp.ios"
NATIVE_BENCH_NODE="$(command -v node)"
export NATIVE_BENCH_NODE

sed 's/ENVIRONMENT=staging/ENVIRONMENT=adhoc/' .env.staging > .env.adhoc
chmod +x "$NATIVE_BENCH_TRACE"/trace-{node,hermes}.sh
cd Mobile-Expensify/iOS
printf '\nexport NODE_BINARY=%q\n' "$NATIVE_BENCH_TRACE/trace-node.sh" >> .xcode.env.local

if [[ "${EARLY_BUNDLE:-false}" == true ]]; then
    bundle exec ruby "$NATIVE_BENCH_TRACE/prepare-early-bundle.rb" Expensify.xcodeproj
fi

{
    date -u +%FT%TZ
    sw_vers
    sysctl hw.model hw.ncpu hw.memsize
    xcodebuild -version
    xcrun --sdk iphoneos --show-sdk-version
    node --version
    git -C "$APP_ROOT" rev-parse HEAD
    git rev-parse HEAD
    cat Pods/ReactNativeCore-artifacts/.artifacts-version
    printf '\n'
    shasum -a 256 Podfile.lock Pods/Manifest.lock "$APP_ROOT/package-lock.json" "$NATIVE_BENCH_HERMES"
} > "$NATIVE_BENCH_TRACE/manifest.txt"

RESULT="$RUNNER_TEMP/Benchmark.xcresult"
BUILD_STATUS=0
/usr/bin/time -lp -o "$NATIVE_BENCH_TRACE/build.time" \
    xcodebuild -workspace Expensify.xcworkspace -scheme 'Expensify AdHoc' \
    -configuration AdHoc -sdk iphoneos -destination 'generic/platform=iOS' \
    -derivedDataPath "$RUNNER_TEMP/BenchmarkDerivedData" -resultBundlePath "$RESULT" \
    -showBuildTimingSummary CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
    NATIVE_BENCH_BUNDLE_DIR="$RUNNER_TEMP/benchmark-bundle" \
    HERMES_CLI_PATH="$NATIVE_BENCH_TRACE/trace-hermes.sh" build \
    > "$RUNNER_TEMP/ios-build.log" 2>&1 || BUILD_STATUS=$?
printf '%d\n' "$BUILD_STATUS" > "$NATIVE_BENCH_TRACE/exit-code.txt"

grep -A 45 'Build Timing Summary' "$RUNNER_TEMP/ios-build.log" > "$NATIVE_BENCH_TRACE/xcode-timing.txt" || true
if [[ "$BUILD_STATUS" != 0 ]]; then
    grep -Em 35 '(^| )error:|^\*\* BUILD FAILED' "$RUNNER_TEMP/ios-build.log" | cut -c1-600 || true
fi

TRACE_STATUS=0
if [[ -d "$RESULT" ]]; then
    xcrun xcresulttool get log --type build --compact --path "$RESULT" |
        python3 "$NATIVE_BENCH_TRACE/summarize-xcode.py" "$NATIVE_BENCH_TRACE" || TRACE_STATUS=$?
fi
if [[ "$BUILD_STATUS" != 0 ]]; then
    exit "$BUILD_STATUS"
fi
if [[ "$TRACE_STATUS" != 0 ]]; then
    echo "Could not extract the Xcode activity log" >&2
    exit "$TRACE_STATUS"
fi
for ARTIFACT in repack.time hermes.time compose.time copy-debugid.time activity-summary.json; do
    if [[ ! -s "$NATIVE_BENCH_TRACE/$ARTIFACT" ]]; then
        echo "Missing measurement: $ARTIFACT" >&2
        exit 1
    fi
done

if [[ "${EARLY_BUNDLE:-false}" == true ]]; then
    python3 "$NATIVE_BENCH_TRACE/check-bundle.py" \
        "$RUNNER_TEMP/benchmark-bundle/payload" \
        "$RUNNER_TEMP/BenchmarkDerivedData/Build/Products/AdHoc-iphoneos/Expensify.app" \
        "$PWD/main.jsbundle" "$PWD/../main.jsbundle.map" \
        > "$NATIVE_BENCH_TRACE/bundle-verification.txt"
fi
