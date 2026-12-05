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
        BASELINE_ARGS=()
        CANDIDATE_ARGS=(--memory-cache)
        ;;
    app-cjs-loader)
        BASELINE=main-thread-cjs
        CANDIDATE=worker-cjs
        BASELINE_ARGS=(--app-cjs-placement main)
        CANDIDATE_ARGS=(--app-cjs-placement worker)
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

status=0
for target in android ios; do
    run_replay "$target" "$target-$BASELINE-1" --rock-only "${BASELINE_ARGS[@]}"
    run_replay "$target" "$target-$CANDIDATE-1" --rock-only "${CANDIDATE_ARGS[@]}"
    run_replay "$target" "$target-$CANDIDATE-2" --rock-only "${CANDIDATE_ARGS[@]}"
    run_replay "$target" "$target-$BASELINE-2" --rock-only "${BASELINE_ARGS[@]}"
    PARITY_ARGS=()
    if [[ "$EXPERIMENT" == app-cjs-loader ]]; then
        run_replay "$target" "$target-original" --rock-only --module-digest
        PARITY_ARGS+=(--module-digest)
    fi
    run_replay "$target" "$target-$BASELINE-parity" --fixed-debug-id "${PARITY_ARGS[@]}" "${BASELINE_ARGS[@]}"
    if [[ "$EXPERIMENT" == app-cjs-loader ]]; then
        if cmp -s "$TOOLS/runs/$target-original/module-digest.json" "$TOOLS/runs/$target-$BASELINE-parity/module-digest.json"; then
            echo "$target: App module source digest matches the unchanged control." | tee -a "$RESULTS/parity.txt"
        else
            echo "$target: Original and matched main-thread control have different App module output." | tee -a "$RESULTS/parity.txt"
            status=1
        fi
    fi
    run_replay "$target" "$target-$CANDIDATE-parity" --fixed-debug-id "${CANDIDATE_ARGS[@]}"
    printf '%s: ' "$target" | tee -a "$RESULTS/parity.txt"
    python3 "$TOOLS/replay.py" compare "$target-$BASELINE-parity" "$target-$CANDIDATE-parity" 2>&1 | tee -a "$RESULTS/parity.txt" || status=1
done
exit "$status"
