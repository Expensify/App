#!/bin/bash
#
# Recover from a Maven conflict without overwriting a version that may be partially uploaded.

set -euo pipefail

readonly ARTIFACTS_DIR="$1"
readonly MAX_ATTEMPTS=3
readonly RETRY_DELAY_SECONDS=5
PUBLISHER_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
readonly PUBLISHER_ROOT
PUBLISH_LOG="$(mktemp)"
trap 'rm -f "$PUBLISH_LOG"' EXIT

PREVIOUS_ITERATION=-1
for ((ATTEMPT = 1; ATTEMPT <= MAX_ATTEMPTS; ATTEMPT++)); do
    PATCHED_VERSION="$("$PUBLISHER_ROOT/.github/scripts/getNewPatchedRNVersion.sh")"
    PATCH_ITERATION="${PATCHED_VERSION##*-}"

    # The version API may not list a partially uploaded version immediately.
    if (( PATCH_ITERATION <= PREVIOUS_ITERATION )); then
        PATCH_ITERATION=$((PREVIOUS_ITERATION + 1))
        PATCHED_VERSION="${PATCHED_VERSION%-*}-${PATCH_ITERATION}"
    fi
    echo "Publishing ${PACKAGE_NAME} iOS artifacts as ${PATCHED_VERSION} (attempt ${ATTEMPT}/${MAX_ATTEMPTS})."

    if ./android/gradlew --info -p scripts/artifacts-utils/ios/publish publish \
        --project-prop "artifactsDir=$ARTIFACTS_DIR" --project-prop "patchedVersion=$PATCHED_VERSION" \
        --project-prop "patchesHash=$PATCHES_HASH" --project-prop "hermesVersion=$HERMES_VERSION" \
        --project-prop "packageName=$PACKAGE_NAME" 2>&1 | tee "$PUBLISH_LOG"; then
        exit 0
    else
        PUBLISH_STATUS=$?
    fi

    if (( ATTEMPT == MAX_ATTEMPTS )) ||
        ! grep -Eq 'Could not PUT .*Received status code 409 from server: Conflict' "$PUBLISH_LOG"; then
        exit "$PUBLISH_STATUS"
    fi

    PREVIOUS_ITERATION="$PATCH_ITERATION"
    echo "::warning::Maven rejected ${PACKAGE_NAME}:${PATCHED_VERSION} with a conflict. Retrying with a new version."
    sleep "$((RETRY_DELAY_SECONDS * ATTEMPT))"
done
