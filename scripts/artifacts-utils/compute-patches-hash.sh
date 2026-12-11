#!/bin/bash

# cspell:ignore numstat

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"
readonly SCRIPT_DIR
source "$SCRIPT_DIR/../shellUtils.sh"

if [ $# -eq 0 ]; then
    error "Please provide at least one path as an argument"
    exit 1
fi

PATCH_DIRS=("$@")
readonly PATCH_DIRS
readonly APP_BUNDLE_TASK='node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/src/main/kotlin/com/facebook/react/tasks/BundleHermesCTask.kt'

function isAppBundlePatch() {
    local changes
    changes=$(git -C "$SCRIPT_DIR/../.." apply --numstat --summary < "$1" 2>/dev/null) || return 1
    # The native artifact publishers never run the Android application bundle task.
    # Require one text edit with no creation, deletion, rename, or mode change.
    [[ "$changes" =~ ^[0-9]+$'\t'[0-9]+$'\t'"$APP_BUNDLE_TASK"$ ]]
}

PATCHES_HASH=$(
    find "${PATCH_DIRS[@]}" -type f \( -name "react-native+*.patch" -o -name "@react-native+*.patch" \) -print0 |
        while IFS= read -r -d '' patch; do
            if ! isAppBundlePatch "$patch"; then
                digest=$(sha256sum < "$patch")
                printf '%s %s\n' "${patch##*/}" "${digest%% *}"
            fi
        done | sort | sha256sum | awk '{print $1}'
)

echo "$PATCHES_HASH"
