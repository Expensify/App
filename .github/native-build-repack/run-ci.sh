#!/bin/bash
# Compare cold bundle cache policies without publishing bundle or map contents.
set -euo pipefail

APP="$PWD"
TOOLS="$(cd "$(dirname "$0")" && pwd)"
RESULTS="$RUNNER_TEMP/repack-results"
NODE="$(command -v node)"
HERMESC="$APP/node_modules/hermes-compiler/hermesc/linux64-bin/hermesc"
mkdir -p "$RESULTS"

run_replay() {
    local target="$1" name="$2" status=0
    shift 2
    # Equalize the starting cache state; measuring a reset on only one side would bias the comparison.
    rm -rf -- "$APP/node_modules/.cache/rspack"
    python3 "$TOOLS/replay.py" run --app "$APP" --platform "$target" --name "$name" \
        --node "$NODE" --hermesc "$HERMESC" "$@" || status=$?
    python3 "$TOOLS/summarize.py" "$TOOLS/runs/$name" "$name" | tee -a "$RESULTS/timings.jsonl"
    return "$status"
}

for target in android ios; do
    run_replay "$target" "$target-persistent-1" --rock-only
    run_replay "$target" "$target-memory-1" --rock-only --memory-cache
    run_replay "$target" "$target-memory-2" --rock-only --memory-cache
    run_replay "$target" "$target-persistent-2" --rock-only
    run_replay "$target" "$target-persistent-parity" --fixed-debug-id
    run_replay "$target" "$target-memory-parity" --fixed-debug-id --memory-cache
    printf '%s: ' "$target" | tee -a "$RESULTS/parity.txt"
    python3 "$TOOLS/replay.py" compare "$target-persistent-parity" "$target-memory-parity" | tee -a "$RESULTS/parity.txt"
done
