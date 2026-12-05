#!/bin/bash
# Compare a cold bundle setting without publishing bundle or map contents.
set -euo pipefail

APP="$PWD"
TOOLS="$(cd "$(dirname "$0")" && pwd)"
RESULTS="$RUNNER_TEMP/repack-results"
NODE="$(command -v node)"
HERMESC="$APP/node_modules/hermes-compiler/hermesc/linux64-bin/hermesc"
mkdir -p "$RESULTS"

case "$EXPERIMENT" in
    cache)
        BASELINE=persistent
        CANDIDATE=memory
        CANDIDATE_ARG=--memory-cache
        ;;
    app-cjs-loader)
        BASELINE=main-thread-cjs
        CANDIDATE=worker-cjs
        CANDIDATE_ARG=--app-cjs-worker
        ;;
    *)
        echo "Unknown experiment" >&2
        exit 1
        ;;
esac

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
    if [[ "$target" == android && "$EXPERIMENT" == app-cjs-loader ]]; then
        run_replay "$target" "$target-profile" --rock-only --profile-cpu
    fi
    run_replay "$target" "$target-$BASELINE-1" --rock-only
    run_replay "$target" "$target-$CANDIDATE-1" --rock-only "$CANDIDATE_ARG"
    run_replay "$target" "$target-$CANDIDATE-2" --rock-only "$CANDIDATE_ARG"
    run_replay "$target" "$target-$BASELINE-2" --rock-only
    run_replay "$target" "$target-$BASELINE-parity" --fixed-debug-id
    run_replay "$target" "$target-$CANDIDATE-parity" --fixed-debug-id "$CANDIDATE_ARG"
    printf '%s: ' "$target" | tee -a "$RESULTS/parity.txt"
    python3 "$TOOLS/replay.py" compare "$target-$BASELINE-parity" "$target-$CANDIDATE-parity" | tee -a "$RESULTS/parity.txt"
done
