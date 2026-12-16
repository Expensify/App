# CI typecheck performance investigation

Status: findings doc. Companion branch `perf/typecheck-checkers-concurrency` (stacked on `resolve-pr-107739-conflicts`) implements the Tier 1 changes so CI can measure them.

## What we investigated

PR #107739 splits the app typecheck into web and native programs (`tsconfig.app.native.json`, errors tracked in `config/typescript/native-baseline.tsv`). The `typecheck` CI step went from a median of 83-87s on `main` to a median of ~182-189s on this branch. Six specialist agents investigated in parallel: local benchmarks, web research on tsgo, tsconfig file-overlap analysis, CI workflow analysis, run-log root-cause analysis, and alternative architectures. A Fable 5.2 review pass challenged the findings.

## What the data says

### The gap has two parts

- **CPU floor**: the branch checks `src` three times (web, native, jest) instead of twice (web, jest on main). Local CPU-seconds went 207 to 309 (1.49x). Runner cores are ~1.6x slower than the benchmark Mac. 87s x 1.49 = ~130s, and the fastest branch CI run was 120s. Cores and extra work explain the floor, not the median.
- **Memory oversubscription**: the concurrent fan-out peaks at 16.9GB of combined tsgo RSS (jest alone 10.4GB, web 7.2GB, native 6.6GB, victory 3.9GB) on a 16GB runner. That swaps. The evidence is the distribution: 19 branch runs have median 189s, stdev 76s, CV 0.37 (main: 87s, stdev 23s, CV 0.25), with a same-day spread of 134-419s on nearly identical commits. A deterministic slowdown cannot produce that spread; contention can. All 146 sampled runs used identical `blacksmith-4vcpu-ubuntu-2404` runners, so runner mix is ruled out. No OOM kills appear in logs, which is consistent with swap (slow, not fatal).

### Duplicated work (measured file overlap)

30,278 src file-checks over 9,634 unique src files = 3.14x duplication.

| Program | Unique value | Duplicate cost |
|---|---|---|
| app.web | baseline program | - |
| app.native | 655 `.native/.ios/.android` variants | 8,861 files shared with web; semantically required (different `lib`/`moduleSuffixes`, which is the point of the native check) |
| jest | ~368 test entry points + mocks | 7,787 src files re-checked with byte-identical options to web (zero unique src diagnostics); ~2,800 test-helper files |
| victory | 26 files | 3,851 src files, 100% duplicated by web+native |

### The setupNode regression is separate and self-heals

The ~50-100s setupNode slowdown on this PR is a sticky-disk cache-key miss: the key hashes `patches/**` (`.github/actions/composite/setupNode/action.yml:58`) and this PR changes 5 patch files while `package-lock.json` is unchanged. It is a correct miss, not a bug. It resolves after merge + seedCache. No action.

## Benchmark results (14-core/48GB Mac, tsgo 7.0.2, cold tsbuildinfo)

| Variant | Wall | CPU-seconds | Peak RSS |
|---|---|---|---|
| Baseline (concurrent, default checkers) | 35.5-37.1s | 296-300 | 16.9GB (sum of tsgo children) |
| `--checkers 2` | 40.0-40.2s (+13%) | 220-224 (-25%) | 8.7-8.9GB per-run peak (-20%) |
| Sequential (largest first) | 61s | 221-227 | 11.1GB |

After the Tier 1 changes (semaphore + `--checkers 2` + narrowed jest include), measured on the same Mac: **38-39s wall, ~146 CPU-seconds, ~6.1GB peak RSS** vs baseline 35.5s / 298 CPU-s / 16.9GB. On this 14-core Mac wall time is slightly worse because cores are not scarce here. On the 4-vCPU/16GB CI runner, CPU work and peak memory are the scarce resources, and both drop hard.

## What we changed (Tier 1, in the companion branch)

1. **`--checkers 2`** on every `tsc --build` invocation (`scripts/typecheck.ts`). Officially recommended for CI runners in the TS 7.0 announcement. Cuts CPU work ~25% and per-process memory ~20%.
2. **Two builds at a time, heaviest first** (jest, then web and native, then victory, then the small ones) instead of all seven at once. Caps combined peak RSS well under 16GB.
3. **Narrowed `tsconfig.jest.json` include** from all of `tests/` to `tests/**/*.test.ts(x)` + `tests/globals.d.ts` + `jest/` + mocks. The jest program went from 7,900 to 6,120 src files and from 3,187 to 394 test-root files. Coverage effect: a type error in a test helper that no test imports is no longer caught, but an unimported helper cannot break a test, because tsc still checks every file a test transitively imports.

Verified: full `bun scripts/typecheck.ts` passes (including the native baseline comparison), oxlint clean, `npm run spell-changed` clean.

## Hypothetical CI gains

| Change | Expected CI effect | Confidence |
|---|---|---|
| Tier 1 (this branch) | Median 189s to roughly 120-150s: removes most swap stalls (~60-90s of the tail/median gap) and 25% of CPU work. Best-case runs stay ~120s (CPU floor). | Medium-high. Local numbers are solid; the CI transfer is inferred. |
| `--checkers 2` alone | ~25% less CPU work + less memory | High (measured) |
| Semaphore alone | Peak RSS ~17GB to ~13-15GB | High (measured) |
| Jest include narrowing | Fewer files, smaller share | Medium |
| 8vCPU runner (Tier 2) | Floor from ~120s to ~70-90s. Does NOT fix memory if the 8vCPU runner is also 16GB. | Medium; needs Blacksmith pricing/RAM check first |
| tsbuildinfo cache, 5 non-native projects (Tier 2) | Same-SHA reruns near-instant; partial win on fresh pushes | Medium |
| TS 7.1 upgrade (Tier 3) | Official 7.1-RC benchmarks: -25-30% memory, -17-54% time on large codebases | High for the compiler, unknown for this repo; RC only, stricter distributive-conditional checks may add errors |
| Merge victory into app.web (Tier 3) | Removes a whole 3.9GB program and ~14% of checked work | Medium; node types vs web's restricted `types` resolution is the risk |
| Full tsbuildinfo cache incl. native (Tier 3) | Potentially 182s to 60-90s | Blocked: incremental native runs only report changed-file errors, and `checkNativeBaseline` would silently erase baseline rows on main. Needs a partial-run-aware fix first |

## Price impact

- Tier 1: **no change**. Same runner, same or fewer runner-minutes (less wall time).
- 8vCPU runner: Blacksmith publishes one Ubuntu rate ($0.004/min), but whether 8vCPU carries a per-minute multiplier is unverified. If wall time halves at 2x rate, cost is neutral; if the multiplier is higher, cost rises. Check the Blacksmith dashboard before switching.
- tsbuildinfo caching: adds ~18MB of cache storage, negligible.
- Matrix split: rejected. 7-way split multiplies checkout/setupNode ~7x for a bounded win; a 2-way split renames the required status context and needs an admin change.

## Type-safety impact

- `--checkers 2`: no intended change to diagnostics. The TS docs warn that "in rare cases, varying the number of checkers may surface order-dependent results", so the first CI run on this branch doubles as the check that output is identical.
- Concurrency semaphore: none. Same checks, different order.
- Jest include narrowing: the only real coverage change, described above (unimported test helpers no longer checked). Everything a test imports is still checked.
- Rejected as unsafe: caching the native project's tsbuildinfo before the baseline partial-run fix (can silently erase baseline rows on main), dropping the native program (loses the PR gate on new native errors), merging jest into web (loses platform-suffix resolution for mocks).

## What is still open

1. Read the CI numbers from this branch's own runs (that is why it is pushed).
2. Fable review of the whole picture (running; its verdict may adjust the ranking above).
3. Decide on TS 7.1 when stable lands (~2 weeks after the Dec 4 RC post).
4. Decide on 8vCPU after confirming its RAM and price multiplier.
5. Optional diagnostic: per-project elapsed + peak RSS printing in `scripts/typecheck.ts` would make any future CI regression attributable in one run.