# CI typecheck performance investigation

Status: findings doc, revised after an adversarial review pass (Claude Fable 5.2) challenged the first draft. Companion branch `perf/typecheck-checkers-concurrency` (stacked on `resolve-pr-107739-conflicts`) carries the changes this branch recommends so CI can measure them.

## What we investigated

PR #107739 splits the app typecheck into web and native programs (`tsconfig.app.native.json`, errors tracked in `config/typescript/native-baseline.tsv`). The `typecheck` CI step went from a median of 83-87s on `main` to a median of ~182-189s on this branch. Six specialist agents investigated in parallel: local benchmarks, web research on tsgo, tsconfig file-overlap analysis, CI workflow analysis, run-log root-cause analysis, and alternative architectures. Fable then reviewed all of it against the repo source and re-ran key measurements.

## What the data says

### The gap has two candidate explanations, one proven, one open

- **CPU floor (proven)**: the branch checks `src` three times (web, native, jest) instead of twice (web, jest on main). Local CPU-seconds went 207 to 309 (1.49x). Runner cores are ~1.6x slower than the benchmark Mac. 87s x 1.49 = ~130s, and the fastest branch CI run was 120s. Cores and extra work explain the floor.
- **Memory/swap (plausible, unproven)**: the concurrent fan-out peaks at ~16.9GB of combined tsgo RSS (jest alone 10.4GB, web 7.2GB, native 6.6GB, victory 3.9GB) on a 16GB runner. The variance argument for swap (branch CV 0.37 vs main 0.25, same-day spread 134-419s) was weakened on review: drop the two sticky-disk-429 outliers (347s, 419s) and the branch CV is 0.235, statistically the same as main. Nothing in the logs proves swapping. This is why the branch does NOT serialize builds yet; it adds instrumentation first (see below).

### Duplicated work (measured file overlap, re-verified)

~30,240 src file-checks over 9,634 unique src files = ~3.1x duplication.

| Program | Unique value | Duplicate cost |
|---|---|---|
| app.web | baseline program | - |
| app.native | 658 `.native/.ios/.android` variants + `src/types/native` | 8,861 files shared with web; semantically required (different `lib`/`moduleSuffixes`, which is the point of the native check) |
| jest | test suites + mocks; 113 src files web lacks (95 platform-suffixed, 18 mocks) | 7,787 src files re-checked with identical compiler options to web |
| victory | 26 files | 3,851 src files, 100% duplicated by web+native |

### The setupNode regression is separate and self-heals

The ~50-100s setupNode slowdown on this PR is a sticky-disk cache-key miss: the key hashes `patches/**` (`.github/actions/composite/setupNode/action.yml:58`) and this PR changes patch-related files while `package-lock.json` is unchanged. It is a correct miss, not a bug. It resolves after merge + seedCache. No action.

## Benchmark results (14-core/48GB Mac, tsgo 7.0.2, cold tsbuildinfo)

Baseline (all projects concurrent, default checkers): 35.5-37.1s wall, ~298 CPU-seconds, ~16.9GB peak combined tsgo RSS.

| Variant | Result | Review verdict |
|---|---|---|
| `--checkers 2`, whole script | ~220 CPU-s (-25%), wall +13% | Real, but overstated as a CI predictor: native alone shows CPU -6%, RSS -12%, wall +65%. Much of the whole-script cut is contention relief, and sequential builds got the same -25% CPU at default checkers. |
| Sequential (largest first) | 61s wall, ~224 CPU-s | Rejected as a change; kept only as a data point |
| `GOMEMLIMIT=4GiB` on native | RSS 5.0GB but CPU 509s vs 57s | Rejected: GC thrash |
| `--checkers 2` diagnostics | Native output byte-identical at 1, 2 and 4 checkers (2,014 errors, 416 files) | Safe at HEAD |

## What this branch changes

1. **`--checkers 2`** on every `tsc --build` invocation (`scripts/typecheck.ts`). Officially recommended for CI runners in the TS 7.0 announcement. Locally a modest CPU cut for some wall-time cost; the CI effect is the open question this branch measures.
2. **Diagnostic instrumentation** in `scripts/typecheck.ts`: per-project wall time and exit code printed as each build finishes, plus host memory state (`free -m`, `swapon --show`, per-project RSS via `ps`) on Linux runners. One CI run with this answers the swap question directly: if `swapon` shows usage and per-project RSS sums near 16GB on slow runs, memory is the cause; if slow runs show uniform timing with no swap, it is host noise.
3. **Nothing else.** The first draft of this branch also narrowed `tsconfig.jest.json`'s include; that was wrong and has been dropped (see below).

### What review killed and why

- **Jest include narrowing (dropped)**: the draft globbed `tests/**/*.test.ts(x)`, but `jest.config.js:23-28` also runs every `.ts(x)` under `tests/ui`, `tests/unit`, `tests/actions`, `tests/navigation` and every `*Test.ts(x)` anywhere. The draft would have removed ~2,700 of 3,187 test files from the type gate while the gate stayed green. A correct narrowing (mirroring `testMatch` exactly) saves at most ~123 root files, which does not justify the fragility of keeping a glob in sync with `jest.config.js`.
- **2-at-a-time concurrency semaphore (deferred, not dropped)**: built on the swap theory, which review showed is unproven. `MAX_CONCURRENT_BUILDS` exists in the script set to `Infinity` (current behavior) with the knob ready; flip it to 2 only if the instrumented CI run shows memory pressure. If enabled, it should be a cost-sorted worker pool, not a fixed "two biggest first".
- **Victory merge into app.web (rejected)**: victory loads `node` types (`server/victory-chart-renderer/tsconfig.json:5`); merging leaks Node globals into ~9,000 web files to save ~7s off the critical path.
- **`GOMEMLIMIT`/`GOGC` (rejected)**: measured GC thrash (CPU 509s vs 57s at 4GiB).
- **tsbuildinfo cache including native (gated)**: review doubts the "erases baseline rows" hazard (a warm no-change replay re-printed all 2,014 errors in 1.7s), but the partial-change case is untested, and a false green fails main and blocks deploys. Gate: test replay with one edited source file first. For the 5 non-native projects the cache is safe and can be tried independently.

## Hypothetical CI gains (step time, against today's 189s median, 120s best)

| Change | Step after | Coverage effect | Confidence |
|---|---|---|---|
| `--checkers 2` (this branch) | 115-170s | None found; output byte-identical locally | Medium |
| Instrumentation only | no change, one run is diagnostic | None | High |
| Semaphore, if swap is proven | 95-130s on top of the above | None | Medium |
| 8vCPU runner (`typecheck.yml:16`) | 65-95s | None | High that it helps; 8vCPU runners have 32GB (Blacksmith docs), so this also fixes the memory headroom question |
| tsbuildinfo cache, non-native | 60-190s, depends on diff size | False-green risk until replay is tested | Low-medium |
| TS 7.1 upgrade | vendor says -17 to -54% time, -25 to -30% memory; unverified for this repo | May add errors (stricter distributive-conditional checks); baseline rewrite | Medium; RC only until stable (~2 weeks after the Dec 4 RC post) |
| Web merged into jest program | 85-110s | Jest globals/mocks become visible to src (`tsconfig.app.web.json` excludes them today); design decision for the PR owner | Medium |

## Price impact

Blacksmith lists $0.004 per 2-vCPU-minute, scaling linearly (4vCPU ~$0.008/min, 8vCPU ~$0.016/min; derived, rounding undocumented). Volume is roughly 10,000 typecheck jobs a month (2,056 PR runs in 7 days, 1,621 preDeploy runs in 30 days).

| Scenario | Job time | List cost/month |
|---|---|---|
| main | ~115s incl. setupNode | ~$150 |
| Branch as-is, cache healed | ~220s | ~$290 |
| This branch (`--checkers 2`) | 140-180s | $190-240 |
| 8vCPU | 95-120s | $250-320 |

- This branch: no runner change, cost moves only with wall time (down or flat).
- 8vCPU: roughly cost-neutral vs the branch as-is, because the doubled per-minute rate offsets the halved wall time, and checkout/setupNode get billed at double rate.
- Critical path: on this PR, `test.yml` took longer than typecheck in 3 of 3 paired runs. The typecheck regression is mostly cost and tail latency, not median PR wait.

## Type-safety impact

- `--checkers 2`: no diagnostic change found (byte-identical native output at 1/2/4 checkers). The TS docs warn of rare order-dependent results with varying checker counts, so the first CI run doubles as the check.
- Instrumentation: pure stdout, no behavior change.
- Nothing on this branch removes any checked file. The jest narrowing that would have was caught in review and dropped.

## What is still open

1. CI numbers from this branch's own runs (needs a PR or a workflow dispatch; `typecheck.yml` triggers on PR open/synchronize only).
2. Flip `MAX_CONCURRENT_BUILDS` to 2 only if the instrumented run shows swap.
3. TS 7.1 when stable lands.
4. 8vCPU decision (price derived, not confirmed; check the Blacksmith dashboard).
5. tsbuildinfo cache spike: non-native projects first; native only after a one-file-edit replay test.
6. Design decision for the PR owner: merge web into the jest program (biggest single dedup, ~7,800 fewer src checks, cost is jest globals leaking into src).