#!/bin/bash
# Compare a cold bundle setting without publishing bundle or map contents.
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

verify_normalization() {
    local target="$1" bundled_map="$2"
    local original="$TOOLS/runs/$target-original" options="$TOOLS/runs/$target-options"
    local status=0
    run_replay "$target" "$target-original" --fixed-debug-id --module-digest
    run_replay "$target" "$target-options" --fixed-debug-id --module-digest --app-cjs-placement main
    if cmp -s "$original/module-digest.json" "$options/module-digest.json"; then
        echo "$target: Normalized module graph, chunk membership, and transformed App module sources match." | tee -a "$RESULTS/parity.txt"
    else
        echo "$target: Normalized graph or code differs." | tee -a "$RESULTS/parity.txt"
        status=1
    fi

    # Check the actual deterministic-ID release maps before comparing diagnostic named-ID output.
    "$NODE" --max-old-space-size=8192 "$TOOLS/summarize-symbolication.cjs" "$original/output/maps/$bundled_map" > "$original/symbolication.json"
    "$NODE" --max-old-space-size=8192 "$TOOLS/summarize-symbolication.cjs" "$options/output/maps/$bundled_map" > "$options/symbolication.json"
    if cmp -s "$original/symbolication.json" "$options/symbolication.json"; then
        echo "$target: Matching symbolication samples $(jq -c '{count}' "$original/symbolication.json")." | tee -a "$RESULTS/parity.txt"
    else
        echo "$target: Original and optioned symbolication samples differ." | tee -a "$RESULTS/parity.txt"
        status=1
    fi

    run_replay "$target" "$target-original-named" --fixed-debug-id --named-module-ids
    run_replay "$target" "$target-options-named" --fixed-debug-id --named-module-ids --app-cjs-placement main
    printf '%s normalized factories and maps: ' "$target" | tee -a "$RESULTS/parity.txt"
    python3 "$TOOLS/replay.py" compare "$target-original-named" "$target-options-named" 2>&1 | tee -a "$RESULTS/parity.txt" || status=1
    return "$status"
}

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
    app-cjs-normalization)
        verify_normalization android index.android.bundle.map
        verify_normalization ios main.jsbundle.map
        exit
        ;;
    *)
        echo "Unknown experiment" >&2
        exit 1
        ;;
esac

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
