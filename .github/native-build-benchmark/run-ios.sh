#!/bin/bash
# Capture timings from an unsigned iOS AdHoc build with empty DerivedData.
set -euo pipefail

APP_ROOT="$PWD"
export IS_HYBRID_APP=true RCT_NO_LAUNCH_PACKAGER=1 SENTRY_DISABLE_AUTO_UPLOAD=true
export NATIVE_BENCH_TRACE="$RUNNER_TEMP/native-build-benchmark"
export NATIVE_BENCH_HERMES="$APP_ROOT/node_modules/hermes-compiler/hermesc/osx-bin/hermesc"
NATIVE_BENCH_NODE="$(command -v node)"
export NATIVE_BENCH_NODE

if [[ "${RELEASE:-false}" == true ]]; then
    CONFIGURATION=Release
    SCHEME="Expensify"
    export ENVFILE="$APP_ROOT/Mobile-Expensify/.env.production.hybridapp.ios"
else
    CONFIGURATION=AdHoc
    SCHEME="Expensify AdHoc"
    export ENVFILE="$APP_ROOT/Mobile-Expensify/.env.adhoc.hybridapp.ios"
    sed 's/ENVIRONMENT=staging/ENVIRONMENT=adhoc/' .env.staging > .env.adhoc
fi
chmod +x "$NATIVE_BENCH_TRACE"/trace-{node,hermes}.sh

# Keep the compiler on the prebuilt path so the candidate uses the same path
# check it uses when compiling with the real Hermes binary.
HERMES_WRAPPER="$NATIVE_BENCH_TRACE/node_modules/hermes-compiler/trace-hermes"
mkdir -p "$(dirname "$HERMES_WRAPPER")"
ln -s "$NATIVE_BENCH_TRACE/trace-hermes.sh" "$HERMES_WRAPPER"
cd Mobile-Expensify/iOS
printf '\nexport NODE_BINARY=%q\n' "$NATIVE_BENCH_TRACE/trace-node.sh" >> .xcode.env.local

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

BUILD_COMMAND=(xcodebuild -workspace Expensify.xcworkspace -scheme "$SCHEME"
    -configuration "$CONFIGURATION" -sdk iphoneos -destination 'generic/platform=iOS'
    -showBuildTimingSummary CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
    HERMES_CLI_PATH="$HERMES_WRAPPER")

if [[ -n "${MOBILE_SHA:-}" ]]; then
    # Confirm the aggregate discards the Pods linker flags before timing the build.
    if ! xcodebuild -project Expensify.xcodeproj -target 'React Native Bundle' \
        -configuration "$CONFIGURATION" -sdk iphoneos -showBuildSettings -json |
        jq -e 'map(select(.target == "React Native Bundle") | (.buildSettings.OTHER_LDFLAGS // "")) == [""]' \
        > "$NATIVE_BENCH_TRACE/bundle-link-flags-check.txt"; then
        echo "Could not verify empty linker flags in the bundle target" >&2
        exit 1
    fi
fi

RESULT="$RUNNER_TEMP/Benchmark.xcresult"
BUILD_STATUS=0
/usr/bin/time -lp -o "$NATIVE_BENCH_TRACE/build.time" "${BUILD_COMMAND[@]}" \
    -derivedDataPath "$RUNNER_TEMP/BenchmarkDerivedData" -resultBundlePath "$RESULT" build \
    > "$RUNNER_TEMP/ios-build.log" 2>&1 || BUILD_STATUS=$?
printf '%d\n' "$BUILD_STATUS" > "$NATIVE_BENCH_TRACE/exit-code.txt"

if [[ -n "${MOBILE_SHA:-}" ]]; then
    grep -F -m 1 -A 8 "Target 'React Native Bundle' in project 'Expensify'" "$RUNNER_TEMP/ios-build.log" \
        > "$NATIVE_BENCH_TRACE/bundle-dependencies.txt" || true
fi
grep -A 45 'Build Timing Summary' "$RUNNER_TEMP/ios-build.log" > "$NATIVE_BENCH_TRACE/xcode-timing.txt" || true
if [[ "$BUILD_STATUS" != 0 ]]; then
    grep -Em 35 '(^| )error:|^Sandbox:|^mkdir:|: unbound variable|Operation not permitted|^\*\* BUILD FAILED' \
        "$RUNNER_TEMP/ios-build.log" | cut -c1-600 || true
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

if [[ -n "${MOBILE_SHA:-}" ]]; then
    python3 "$NATIVE_BENCH_TRACE/check-bundle.py" \
        "$RUNNER_TEMP/BenchmarkDerivedData/Build/Intermediates.noindex/Expensify.build/$CONFIGURATION-iphoneos-react-native-bundle/payload" \
        "$RUNNER_TEMP/BenchmarkDerivedData/Build/Products/$CONFIGURATION-iphoneos" \
        "$PWD/main.jsbundle" "$PWD/../main.jsbundle.map" \
        > "$NATIVE_BENCH_TRACE/bundle-verification.txt"
fi
