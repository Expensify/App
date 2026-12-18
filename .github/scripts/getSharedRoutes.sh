#!/bin/bash
#
# Writes the shared routes of a deployed web build to a file: the first path segments of New Expensify's routes that Expensify Classic also serves.
# Classic's repository generates them from New Expensify's route segments. When that fails, the list the environment already serves is used.
# Exits with 1 and writes no file when neither works.
#
# Usage: getSharedRoutes.sh <output file> <file with New Expensify's route segments>
# Environment: GH_TOKEN, CLASSIC_REF (the branch of Classic's repository that matches the environment), SERVED_URL (the environment's host),
# and optionally MAX_ATTEMPTS and SECONDS_BETWEEN_ATTEMPTS for the wait on Classic's run

set -uo pipefail

readonly OUTPUT_FILE="$1"
readonly ROUTE_FIRST_SEGMENTS_FILE="$2"
readonly CLASSIC_REF="${CLASSIC_REF:-}"
readonly SERVED_URL="${SERVED_URL:-}"
readonly CLASSIC_REPOSITORY="Expensify/Web-Expensify"
readonly WORKFLOW="generateSharedRoutes.yml"
readonly ARTIFACT="sharedRoutes"
readonly SHARED_ROUTES_FILE="sharedRoutes.json"
readonly MAX_ATTEMPTS="${MAX_ATTEMPTS:-60}"
readonly SECONDS_BETWEEN_ATTEMPTS="${SECONDS_BETWEEN_ATTEMPTS:-5}"
readonly MAX_DOWNLOAD_SECONDS=30

# This version of GitHub's API answers a started run with its ID
readonly GITHUB_API_VERSION="2026-03-10"

if ! TEMPORARY_DIRECTORY="$(mktemp -d)"; then
  echo "::warning::Could not create a temporary directory for shared routes, so this build uses its development copy."
  exit 1
fi
readonly TEMPORARY_DIRECTORY
trap 'rm -rf "$TEMPORARY_DIRECTORY"' EXIT

# The web build puts each segment into a regular expression
function isSharedRoutesList {
  # The build parses one JSON document. jq otherwise checks only the last result and accepts a BOM or a trailing NUL.
  jq --exit-status --raw-input --slurp '
    index("\u0000") == null and (startswith("\uFEFF") | not) and
    (fromjson | type == "array" and length > 0 and all(.[]; type == "string" and test("^[A-Za-z0-9_-]+\\z")))
  ' "$1" > /dev/null 2>&1
}

function generateSharedRoutes {
  local runID conclusion routeFirstSegments
  if [[ ! "$MAX_ATTEMPTS" =~ ^[0-9]+$ || ! "$SECONDS_BETWEEN_ATTEMPTS" =~ ^[0-9]+([.][0-9]+)?$ ]]; then
    echo "Expected a numeric attempt limit and polling interval." >&2
    return 1
  fi

  if ! routeFirstSegments="$(cat "$ROUTE_FIRST_SEGMENTS_FILE")" || [[ -z "$routeFirstSegments" ]]; then
    echo "Could not read the build's route segments." >&2
    return 1
  fi

  if ! runID="$(gh api --method POST "repos/$CLASSIC_REPOSITORY/actions/workflows/$WORKFLOW/dispatches" \
    --header "X-GitHub-Api-Version: $GITHUB_API_VERSION" \
    --raw-field ref="$CLASSIC_REF" \
    --raw-field "inputs[routeFirstSegments]=$routeFirstSegments" \
    --jq '.workflow_run_id | select(type == "number")')" || [[ ! "$runID" =~ ^[0-9]+$ ]]; then
    echo "Could not start $WORKFLOW in $CLASSIC_REPOSITORY." >&2
    return 1
  fi
  echo "Started run $runID of $WORKFLOW in $CLASSIC_REPOSITORY."

  conclusion=""
  # Bash otherwise treats a limit with a leading zero as octal
  for ((attempt = 0; attempt < 10#$MAX_ATTEMPTS; attempt++)); do
    if ! conclusion="$(gh run view "$runID" --repo "$CLASSIC_REPOSITORY" --json status,conclusion --jq 'select(.status == "completed") | .conclusion')"; then
      echo "Could not read the status of run $runID." >&2
      return 1
    fi
    if [[ -n "$conclusion" ]]; then
      break
    fi
    sleep "$SECONDS_BETWEEN_ATTEMPTS"
  done
  if [[ "$conclusion" != "success" ]]; then
    echo "Run $runID did not succeed: ${conclusion:-not finished in time}." >&2
    return 1
  fi

  if ! gh run download "$runID" --repo "$CLASSIC_REPOSITORY" --name "$ARTIFACT" --dir "$TEMPORARY_DIRECTORY"; then
    echo "Could not download $ARTIFACT from run $runID." >&2
    return 1
  fi
  if ! isSharedRoutesList "$TEMPORARY_DIRECTORY/$SHARED_ROUTES_FILE"; then
    echo "Run $runID gave a list that can't be used." >&2
    return 1
  fi
  mv "$TEMPORARY_DIRECTORY/$SHARED_ROUTES_FILE" "$OUTPUT_FILE"
}

function downloadServedSharedRoutes {
  local file="$TEMPORARY_DIRECTORY/served.json"
  [[ -n "$SERVED_URL" ]] || return 1
  curl --fail --silent --show-error --location --max-time "$MAX_DOWNLOAD_SECONDS" --output "$file" "$SERVED_URL/$SHARED_ROUTES_FILE" || return 1
  isSharedRoutesList "$file" && mv "$file" "$OUTPUT_FILE"
}

if generateSharedRoutes; then
  echo "Expensify Classic's repository generated the shared routes: $(cat "$OUTPUT_FILE")"
  exit 0
fi

if downloadServedSharedRoutes; then
  echo "::warning::Expensify Classic's repository did not generate the shared routes, so this build uses the list that $SERVED_URL serves: $(cat "$OUTPUT_FILE")"
  exit 0
fi

echo "::warning::Expensify Classic's repository did not generate the shared routes and the environment serves no list, so this build uses its development copy."
exit 1
