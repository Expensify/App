#!/bin/bash
# Separate Hermes bytecode generation from JavaScript bundling.
set -euo pipefail
exec /usr/bin/time -lp -o "${NATIVE_BENCH_TRACE:?}/hermes.time" "${NATIVE_BENCH_HERMES:?}" "$@"
