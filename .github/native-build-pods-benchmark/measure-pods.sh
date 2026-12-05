#!/bin/bash
# Measure the two CocoaPods sequences without invoking Xcode builds or uploading build products.
set -euo pipefail

RESULTS_DIR="$RUNNER_TEMP/pods-results"
SANDBOX="Mobile-Expensify/iOS"
ARTIFACT_DIR="$SANDBOX/Pods/ReactNativeCore-artifacts"
mkdir -p "$RESULTS_DIR"

timed_install() {
    local phase="$1"
    shift
    local status=0
    /usr/bin/time -lp -o "$RESULTS_DIR/$phase.time" "$@" > "$RUNNER_TEMP/$phase.log" 2>&1 || status=$?
    {
        printf 'exit=%s\n' "$status"
        # Keep only status, counts and booleans; CocoaPods logs include paths and resolver details.
        grep -Eo 'There are [0-9]+ dependencies from the Podfile and [0-9]+ total pods installed' "$RUNNER_TEMP/$phase.log" || true
        for diagnostic in 'Missing GitHub token' 'Building react-native from source' 'Using firebase.json from' 'Configuring xcconfig for prebuilt React Native Core' 'Could not fetch a usable' 'status 401' 'status 403' 'status 404'; do
            if grep -Fq "$diagnostic" "$RUNNER_TEMP/$phase.log"; then
                printf '%s\n' "$diagnostic"
            fi
        done
    } > "$RESULTS_DIR/$phase.txt"
    cat "$RESULTS_DIR/$phase.txt"
    return "$status"
}

record_fingerprint() {
    # Rock serializes the complete source list to stderr; publish the digest only.
    npx --no-install rock fingerprint -p ios --raw > "$RESULTS_DIR/$1.sha1" 2> "$RUNNER_TEMP/$1.log"
    grep -Eq '^[0-9a-f]{40}$' "$RESULTS_DIR/$1.sha1"
}

run_rock_install() {
    # This is the call Rock 0.13.4's buildApp makes on a native artifact miss.
    node --input-type=module <<'JS'
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const root = process.cwd();
const helper = path.join(root, 'node_modules/@rock-js/platform-apple-helpers/dist/src/lib/utils/pods.js');
const {installPodsIfNeeded} = await import(pathToFileURL(helper));
const didInstall = await installPodsIfNeeded(root, 'ios', path.join(root, 'Mobile-Expensify/iOS'), true, path.join(root, 'node_modules/react-native'), undefined, false);
if (!didInstall) {
    throw new Error('Expected Rock to install CocoaPods on this runner');
}
JS
}

write_firebase_fixture() {
    # Model Release ordering without accessing the private Firebase file.
    if [[ "$RCT_SYMBOLICATE_PREBUILT_FRAMEWORKS" == 1 ]]; then
        printf '%s\n' '{"react-native":{"analytics_auto_collection_enabled":false}}' > firebase.json
    fi
}

case "$1" in
    prepare)
        test ! -e "$SANDBOX/Pods"
        test ! -e .rock/cache/project.json
        test ! -e firebase.json
        if [[ "$RCT_SYMBOLICATE_PREBUILT_FRAMEWORKS" == 0 ]]; then
            sed 's/ENVIRONMENT=staging/ENVIRONMENT=adhoc/' .env.staging > .env.adhoc
        fi
        record_fingerprint clean
        {
            git rev-parse HEAD
            git -C Mobile-Expensify rev-parse HEAD
            xcodebuild -version
            node --version
            ruby --version
        } > "$RESULTS_DIR/toolchain.txt"
        ;;
    seed)
        # A warm sandbox starts with Pods and archives but the original checkout's project and lockfile.
        for file in Podfile.lock Expensify.xcodeproj/project.pbxproj; do
            cp "$SANDBOX/$file" "$RUNNER_TEMP/$(basename "$file").checkout"
        done
        write_firebase_fixture
        timed_install seed npm run pod-install
        test -s "$ARTIFACT_DIR/.artifacts-version"
        if [[ -f firebase.json ]]; then
            mv firebase.json "$RUNNER_TEMP/benchmark-firebase-fixture.json"
        fi
        for file in Podfile.lock Expensify.xcodeproj/project.pbxproj; do
            cp "$RUNNER_TEMP/$(basename "$file").checkout" "$SANDBOX/$file"
        done
        # The link under /tmp belongs to the creating runner and is absent after a cache restore.
        mv /tmp/expensify-react-native-artifacts/react-hybrid "$RUNNER_TEMP/seed-artifact-links"
        if [[ -d "$SANDBOX/build" ]]; then
            mv "$SANDBOX/build" "$RUNNER_TEMP/seed-pods-build"
        fi
        test ! -e .rock/cache/project.json
        shasum -a 256 "$SANDBOX/Pods/Manifest.lock" > "$RESULTS_DIR/seed-lock.txt"
        ;;
    first-install)
        test ! -e firebase.json
        timed_install first-install env -u GITHUB_TOKEN -u GH_TOKEN npm run pod-install
        grep -Fxq 'Missing GitHub token' "$RESULTS_DIR/first-install.txt"
        if grep -q '^  - React-Core-prebuilt (' "$SANDBOX/Podfile.lock"; then
            printf 'The first install did not enter source mode.\n' >&2
            exit 1
        fi
        ;;
    rock)
        write_firebase_fixture
        record_fingerprint lookup
        if [[ "$BENCH_SEQUENCE" == rock-only ]]; then
            cmp "$RESULTS_DIR/clean.sha1" "$RESULTS_DIR/lookup.sha1"
        fi
        export -f run_rock_install
        timed_install rock bash -c run_rock_install
        cmp "$SANDBOX/Podfile.lock" "$SANDBOX/Pods/Manifest.lock"
        if [[ "$RCT_SYMBOLICATE_PREBUILT_FRAMEWORKS" == 1 ]]; then
            grep -Eq '^0\.88\.1-[0-9]+\+dsym$' "$ARTIFACT_DIR/.artifacts-version"
            grep -Fq 'Using firebase.json from' "$RESULTS_DIR/rock.txt"
        else
            grep -Eq '^0\.88\.1-[0-9]+$' "$ARTIFACT_DIR/.artifacts-version"
            if grep -Fq 'Using firebase.json from' "$RESULTS_DIR/rock.txt"; then
                printf 'AdHoc unexpectedly used Firebase configuration.\n' >&2
                exit 1
            fi
        fi
        grep -Fq 'sync-prebuilt-rncore.sh' "$SANDBOX/Pods/Pods.xcodeproj/project.pbxproj"
        test -s "$SANDBOX/build/generated/ios/ReactAppDependencyProvider/RCTAppDependencyProvider.mm"
        {
            cat "$ARTIFACT_DIR/.artifacts-version"
            printf '\n'
            shasum -a 256 "$SANDBOX/Podfile.lock" "$SANDBOX/Pods/Manifest.lock"
            grep -E '^  - (React-Core-prebuilt|ReactNativeDependencies|hermes-engine|RNFBApp|RNFBAnalytics|RNSentry) \(' "$SANDBOX/Podfile.lock"
        } > "$RESULTS_DIR/final-lock.txt"
        record_fingerprint installed
        ;;
esac
