#!/bin/bash
# Measure an unsigned standalone iOS AdHoc build with clean DerivedData.
set -euo pipefail

declare -r MEASUREMENTS="$RUNNER_TEMP/native-build-benchmark"
declare -r DERIVED_DATA="$RUNNER_TEMP/StandaloneDerivedData"
declare -r RESULT="$RUNNER_TEMP/Standalone.xcresult"
declare -r LOG="$RUNNER_TEMP/standalone-ios-build.log"
declare -r CONFIGURATION=ReleaseAdHoc
declare -r SCHEME="New Expensify AdHoc"
export RCT_NO_LAUNCH_PACKAGER=1 SENTRY_DISABLE_AUTO_UPLOAD=true
export ENVFILE=.env.adhoc

sed 's/^ENVIRONMENT=staging$/ENVIRONMENT=adhoc/' .env.staging > .env.adhoc
{
    date -u +%FT%TZ
    sw_vers
    sysctl hw.model hw.ncpu hw.memsize
    xcodebuild -version
    xcrun --sdk iphoneos --show-sdk-version
    node --version
    git rev-parse HEAD
    cat ios/Pods/ReactNativeCore-artifacts/.artifacts-version
    printf '\n'
    shasum -a 256 package-lock.json ios/Podfile.lock ios/Pods/Manifest.lock
} > "$MEASUREMENTS/manifest.txt"

[[ ! -e "$DERIVED_DATA" ]]
BUILD_STATUS=0
/usr/bin/time -lp -o "$MEASUREMENTS/build.time" xcodebuild \
    -workspace ios/NewExpensify.xcworkspace -scheme "$SCHEME" \
    -configuration "$CONFIGURATION" -sdk iphoneos -destination 'generic/platform=iOS' \
    -derivedDataPath "$DERIVED_DATA" -resultBundlePath "$RESULT" \
    -showBuildTimingSummary CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build \
    > "$LOG" 2>&1 || BUILD_STATUS=$?
printf '%d\n' "$BUILD_STATUS" > "$MEASUREMENTS/exit-code.txt"
grep -A 45 'Build Timing Summary' "$LOG" > "$MEASUREMENTS/xcode-timing.txt" || true

TRACE_STATUS=0
if [[ -d "$RESULT" ]]; then
    xcrun xcresulttool get log --type build --compact --path "$RESULT" |
        python3 "$MEASUREMENTS/summarize-xcode.py" "$MEASUREMENTS" || TRACE_STATUS=$?
fi
if [[ "$BUILD_STATUS" != 0 ]]; then
    grep -Em 35 '^error:|^[^[:space:]].*:[[:digit:]]+: error:|^Sandbox:|^mkdir:|: unbound variable|^\*\* BUILD FAILED' "$LOG" \
        | cut -c1-600 || true
    exit "$BUILD_STATUS"
fi
if [[ "$TRACE_STATUS" != 0 || ! -s "$MEASUREMENTS/tasks.csv" ]]; then
    echo "Could not extract the Xcode activity log" >&2
    exit 1
fi

python3 "$MEASUREMENTS/check-standalone-ios.py" "$VARIANT" "$LOG" "$MEASUREMENTS/tasks.csv" \
    "$DERIVED_DATA" "$CONFIGURATION-iphoneos" | tee "$MEASUREMENTS/verification.txt"
