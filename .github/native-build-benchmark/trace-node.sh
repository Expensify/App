#!/bin/bash
# Measure the JavaScript bundle and source map stages independently.
set -euo pipefail
case "${1:-}" in
    */rock/dist/src/bin.js) PHASE=repack ;;
    */compose-source-maps.js) PHASE=compose ;;
    */copy-debugid.js) PHASE=copy-debugid ;;
    *) exec "${NATIVE_BENCH_NODE:?}" "$@" ;;
esac
exec /usr/bin/time -lp -o "${NATIVE_BENCH_TRACE:?}/$PHASE.time" "${NATIVE_BENCH_NODE:?}" "$@"
