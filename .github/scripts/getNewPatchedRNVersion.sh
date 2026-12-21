#!/bin/bash

set -eo pipefail

if [ -z "$GITHUB_TOKEN" ]; then
    echo "GITHUB_TOKEN env variable is not set"
    exit 1
fi

if [ -z "$ARTIFACT_ID" ]; then
    echo "ARTIFACT_ID env variable is not set"
    exit 1
fi

if [[ "$IS_HYBRID_BUILD" == "true" ]]; then
    readonly PACKAGE="react-hybrid"
else
    readonly PACKAGE="react-standalone"
fi

VERSION="$(jq -r '.dependencies["react-native"]' package.json)"
readonly VERSION

# The versions endpoint returns 404 before the first publish creates the package.
if ! PACKAGE_VERSIONS="$(gh api "/orgs/Expensify/packages/maven/com.expensify.${PACKAGE}.${ARTIFACT_ID}/versions" --paginate --jq '.[].name' 2>&1)"; then
    if ! grep -Eq 'gh: Package not found\. \(HTTP 404\)$' <<< "$PACKAGE_VERSIONS"; then
        printf '%s\n' "$PACKAGE_VERSIONS" >&2
        exit 1
    fi
    PACKAGE_VERSIONS=""
fi

# Filter only versions matching the base React Native version
PACKAGE_VERSIONS="$(echo "$PACKAGE_VERSIONS" | awk -v prefix="${VERSION}-" 'index($0, prefix) == 1')"

# Grab the highest patch version from there
LATEST_PATCHED_VERSION="$(echo "$PACKAGE_VERSIONS" | sort -V | tail -n1)"

if [[ -n "$LATEST_PATCHED_VERSION" ]]; then
    PATCH_ITERATION=${LATEST_PATCHED_VERSION##*-}
    INCREMENTED_PATCH_ITERATION=$((PATCH_ITERATION + 1))
    echo "${VERSION}-${INCREMENTED_PATCH_ITERATION}"
else
    echo "$VERSION-0"
fi
