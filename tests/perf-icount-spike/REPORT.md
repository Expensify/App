# Instruction-count clock for Reassure: local spike (macOS, M3 Pro)

Issue: callstack-internal/expensify-issues#3217. Date: 2026-12-08, CI results added 2026-12-14. Branch
`eliran/3217-instruction-clock-study` (draft PR Expensify/App#109394, a study, not meant to be merged).

**Result in one line:** arm M (below: interpreter-only V8, fixed young generation, minor GC before each function run) on
GitHub `ubuntu-24.04-arm` runners keeps every render test within ~1.3% run to run (time: 10-16% p95) and still shows a
+0.7% change, with no Jest workarounds. See "CI on GitHub Arm" and "Arm M" at the end.

## Idea

Keep Jest + RNTL + Reassure as they are. Only swap the clock Reassure reads (`require('perf_hooks').performance.now()`)
for "CPU instructions retired so far, in millions", read in-process from a small native addon. Then every existing
Reassure test (`measureRenders`, `measureFunction`, `measureAsyncFunction`) reports instructions with no test changes.
Run Jest's node with flags that make V8 do the same work every run.

## What is in this folder

| file | what |
|---|---|
| `addon/icount.c`, `addon/build.sh`, `addon/binding.gyp` | N-API addon. macOS: `thread_selfcounts()` (calling thread) and `proc_pid_rusage()` (process). Linux: `perf_event_open` per thread, user space only. Built with plain `cc`, no network. |
| `clockSetup.js` | Jest setup file: overrides `perf_hooks.performance.now` with the counter when `ICOUNT_CLOCK` is set. Options: `ICOUNT_SEED` (seed falso), `ICOUNT_FREEZE_DATE` (deterministic `Date`). |
| `jest.config.js` | Repo Jest config + clock setup file + type-stripped infra files + own cache. |
| `prepare.mjs` | Writes `.gen/*.mjs`: `jest/resolver.ts`, `environment.ts`, `dependencyExtractor.ts` with types stripped. Needed because Node strips TS types with a WebAssembly module, and `--jitless` turns WebAssembly off. |
| `noWasmPreload.cjs`, `esModuleLexerNoWasm.cjs` | `--require` preload: under `--jitless`, swaps `es-module-lexer` (WASM, used by jest-runtime 30) for its pure-JS build. |
| `run.mjs` | Runs the suites under one or more arms, interleaved; one Reassure `.perf` file per run. |
| `analyze.mjs` | Same-code noise per arm/suite (`--tests`, `--stat`, `--min`), and base-vs-head compare (`--compare`). |
| `noiseStudy.sh` | The exact noise study below (file lists, repeat loop). |
| `calibrate.mjs`, `kernelCheck.mjs` | Counter checks (freshness, linearity, overhead, kernel instructions). |
| `toggleAsciiFastPath.mjs` | Synthetic known regression for detection checks (edits `src/libs/StringUtils/index.ts`; restore with `git checkout`). |
| `clockSanity.perf-sanity.tsx` | Sanity test: 2x work must give 2x instructions. |
| `.github/workflows/instructionClockStudy.yml` | The CI study: counter checks, same-code noise, synthetic regression, on GitHub Arm runners. |
| `addon/probe.c` | Linux diagnostic: opens the counter with several attribute sets and prints what each counts. |

## One command

```sh
tests/perf-icount-spike/addon/build.sh
node tests/perf-icount-spike/run.mjs --arms H --suite render --repeats 3 --out /tmp/icount   # or --suite local
node tests/perf-icount-spike/analyze.mjs /tmp/icount
```

`--arms A,H` interleaves time and instructions. Extra args are Jest test path patterns (e.g. `tests/perf-test/SidebarLinks`).
The first run of a cold worktree must be a non-jitless arm (A or B): a Jest transform-cache miss runs Babel's Hermes
parser, which is WebAssembly. If `node_modules` is a symlink to another checkout, the config maps
`@expensify/react-native-hybrid-app` and `-background-task` back to this tree so `jest/setup.ts` mocks still apply.

## Arms

All arms use Reassure's own node flags (`--expose-gc --no-concurrent-sweeping --max-old-space-size=4096`), `--runInBand`,
`NODE_OPTIONS=--experimental-vm-modules`, as `npm run perf-test` does. Only `--jitless`, `--expose-gc` and
`--max-old-space-size` are accepted in `NODE_OPTIONS`; all other V8 flags here must be on the node command line, so
`run.mjs` spawns `node <flags> jest.js` itself (same as `reassure-cli` does) instead of going through the Reassure CLI.

| arm | clock | extra node flags |
|---|---|---|
| A | time (normal Reassure) | `--max-opt=1` (Reassure default) |
| B | instructions (thread) | `--max-opt=1` |
| C | instructions | `--jitless --single-threaded --predictable` |
| D | instructions | `--no-opt --no-maglev --no-sparkplug` |
| E | instructions | C + `--predictable-gc-schedule` |
| F | instructions | `--jitless` only |
| G | instructions | C + `--no-incremental-marking` |
| **H** | instructions | G + `--hash-seed=1 --random-seed=1` (best) |
| I | instructions | H + deterministic `Date` |
| J | instructions | H + `--min-semi-space-size=128 --max-semi-space-size=128` + full `gc()` before each `measureFunction` run (see "Quantized jumps on CI") |
| **K** | instructions | J with a minor `gc({type: 'minor'})` instead of a full one (best on CI) |
| L | instructions | J without any `gc()` before `measureFunction` runs |
| **M** | instructions | K with `--no-opt --no-maglev --no-sparkplug` instead of `--jitless`: WebAssembly works, no Jest workarounds (pick) |

## Suites (subset, said plainly)

- Render: 18 of 24 `tests/perf-test` files, 47 tests (`measureRenders` and a few `measureFunction`). Left out for time
  only: `MoneyRequestReportTransactionRowWrites` (102 s alone in arm A), `ReportActionsListRowWrites`, `ReportScreenMessages`,
  `SidebarLinksWritePath`, `TodoSearchLiveData`, `WorkspaceWorkflowsSearch` (21-34 s each). All 24 files ran in arm A.
- perf-local: 17 of 23 files, 83 tests. Left out: `ExpensesFromMemberList` (fails on this base in every arm, also time:
  "Couldn't find a navigation object"), `ReportActionsUtils` (70 s, time only), and 4 files whose tests use
  `writeFile: false` and so produce no Reassure output (`ContactImport`, `SuggestionMention`, `TagPickerSearch`, `WorkspaceBulkLookups`).
- Every test in the subsets passed in every arm, including all jitless arms. Render counts never changed between runs.

## Counter findings per OS

**macOS (M3 Pro, no root).**
- `thread_selfcounts(1, ...)` (exported by libsystem_kernel, private header) returns {instructions, cycles} of the
  calling thread. Fresh mid-run: 2000 back-to-back reads never returned the same value. Fixed loop K vs 2K:
  ratio 1.9997 (default node) / 1.9989 (jitless); spread over 15 repeats 0.06-0.14%. Cost: ~1.8k instructions, 110 ns per
  read (2.1k / 145 ns jitless).
- `proc_pid_rusage(RUSAGE_INFO_V4).ri_instructions` is also fresh (not only on context switch), but costs ~8k
  instructions / 470 ns and includes every thread (V8 GC/compiler helpers add up to ~50k between two reads).
  So the spike uses the thread counter.
- The thread counter counts **kernel** instructions too (`proc_pid_rusage` most likely as well; not checked). Proof (`kernelCheck.mjs`): filling a fresh 256 MB buffer costs ~6k extra
  instructions per 16 KB page (page faults) vs refilling it. Also a pure JS loop counts +0.2-0.6% more on E-cores
  (`taskpolicy -b`) than on P-cores. User-only counting on macOS needs kperf/kpc, which needs root. This is the main
  macOS limit (see load check).

**Linux.** `perf_event_open(PERF_COUNT_HW_INSTRUCTIONS, pid=0, cpu=-1, exclude_kernel=1, exclude_hv=1)` per thread,
opened lazily, read with `read()`. Written in `addon/icount.c`; NOT compiled or run here (no Linux toolchain or
Docker on this laptop). Same syscall and event as the prototype's `icount.c` (which counted a child process with
`inherit`), which worked on Blacksmith with `kernel.perf_event_paranoid=-1`. `exclude_kernel` removes the macOS kernel problem. Needs paranoid <= 2.

**Windows.** No user-mode API for instructions retired. `QueryThreadCycleTime` / `QueryProcessCycleTime` give
cycle-ish time (TSC based), which moves with frequency and cache state, so it is a time, not a work count. Hardware
counters need ETW PMC sampling (admin) or a driver. Hosted Windows runners are VMs, PMU access unclear. No code.

## Clock swap check

- `clockSanity.perf-sanity.tsx`: `measureFunction` 1x vs 2x work: 226.59 vs 453.16 (B), 362.17 vs 724.36 (C);
  `measureRenders` 200 vs 400 rows: 119.13 vs 238.05 (B), 182.99 vs 365.62 (C). Ratio 2.00 in every arm, so
  React Profiler `actualDuration` and `measureFunction` both come out in instructions.
- React reads the clock many times per commit (profiler timers around rendered fibers), so each read (~2k instructions) is part of the measured value. Same in
  every run, so it does not add noise, but it inflates the absolute number a little.

## Same-code noise (6 repeats per arm, interleaved, quiet laptop unless noted)

`pair%` = (max - min) / min of Reassure's `meanDuration` over the repeats: the worst diff a baseline-vs-current
compare of the same code could show. `dev%` = max |run - median| / median. Over tests: median / p95 / max.

| arm | suite | tests | median dev | p95 dev | median pair | p95 pair | max pair | pair < 0.5% | pair < 1% | wall s (median) |
|---|---|---|---|---|---|---|---|---|---|---|
| A time (runs 1-3, quiet) | render | 47 | 3.4% | 13.5% | 5.1% | 15.2% | 32.1% | 0 | 1 | 184 |
| A time (runs 1-3, quiet) | local | 83 | 23.9% | 72.8% | 26.5% | 91.0% | 152.5% | 0 | 0 | 61 |
| B jit (max-opt=1) | render | 47 | 0.33% | 1.91% | 0.56% | 2.86% | 5.43% | 22 | 36 | 179 |
| B | local | 83 | 0.39% | 2.13% | 0.62% | 3.85% | 21.8% | 34 | 60 | 60 |
| C jitless/predictable | render | 47 | 0.55% | 1.70% | 0.68% | 1.78% | 2.24% | 15 | 33 | 381 |
| C | local | 83 | 10.7% | 62.5% | 13.6% | 63.4% | 90.1% | 8 | 8 | 92 |
| D interpreter only | render | 47 | 0.68% | 1.83% | 0.96% | 2.24% | 6.16% | 13 | 25 | 197 |
| D | local | 83 | 0.32% | 3.53% | 0.56% | 4.64% | 10.8% | 35 | 65 | 80 |
| **H** (C + no incremental marking + fixed seeds) | render | 47 | **0.12%** | **0.55%** | **0.18%** | **0.69%** | **0.94%** | 40 | **47** | 346 |
| **H** | local | 83 | 0.13% | 3.53% | 0.17% | 4.20% | 20.1% | 58 | 68 | 88 |

Screening, 3 repeats: E local pair median/p95 2.2%/65% (no help); F local 0.28%/4.0%; G local 0.13%/3.9%,
G render 0.20%/0.81% (max 2.1%); I render 0.11%/0.82% (max 1.5%), I local 0.18%/4.1%. Frozen `Date` (I) did not help.

Notes:
- Repeats 4-6 of A-D ran while a second study (E-I screening) ran next to them. That made A (time) much worse (render
  median pair 5% -> 20%) and C-local worse; B and D barely moved. The A rows above use repeats 1-3 only. H repeats 1-3
  ran during that overlap too, repeats 4-6 alone; the H rows use all 6.
- Reassure's own statistics, not the counter, cause part of the tail: run-by-run sequences are nearly identical
  between processes (e.g. `getOptionData` runs 1.693, 1.569, 1.566, 1.674 ... in every process), but its outlier
  removal drops a borderline run in one process and not in another, which moves the mean several %. Using median
  or min of runs did not remove the tail (tried: `--stat median|meanAll|min`).
- The perf-local tail in H is mostly tiny tests: 15 tests under 1M instructions (e.g. `getSubmitToAccountID` = 60k
  instructions). Leaving out tests under 1M instructions: H local median pair 0.16%, p95 2.4%, max 5.4%, 58 of 68 < 1%.
  The rest are bimodal runs (e.g. `reportAttributes ... one changed DM on 5k reports`: each run is 19.03 or 20.8,
  and which runs pay the extra 1.8M changes between processes), and `pushTransactionViolationsOnyxData ... random
  expenses` (3%).
- Random data: `--predictable` / `--random-seed` fix `Math.random`, so falso data is the same in every jitless run
  (B and D are not seeded and were still steadier than C on perf-local, so random data is not the main cause).
  Seeding falso through `ICOUNT_SEED` was not needed for H.
- Why C is bad on perf-local: with `--single-threaded`, GC marking runs as incremental steps on the main thread, inside
  the measured code, and whether a marking cycle is active when a test starts differs per process. Example
  `policiesSelector with 500 policies`: one C process 2.11M every run, the next 3.9M +/- 0.3M. `--no-incremental-marking`
  (G, H) fixes this. In B/D, GC work runs on helper threads, which the thread counter does not see.

## Load check (arm H, all 12 cores busy with `yes`, one run vs the 6 quiet runs)

| suite | median change | p95 | max | tests > 1% |
|---|---|---|---|---|
| A time, render | 71% | 112% | 158% | 47 / 47 |
| A time, local | 98% | 269% | 421% | 83 / 83 |
| H, render | 0.09% | 4.0% | 5.8% | 4 / 47 |
| H, local | 0.09% | 1.1% | 6.4% | 5 / 83 |

Under load H moved several render tests by +3.4% to +5.8% (`MoneyRequestReportActionsList` x3,
`ReplaceOptimisticAgentWithActualAgent`), far outside their quiet band (0.04-0.7%). Most likely the macOS counter's
kernel part (more interrupts and page-fault work on a busy machine) plus E-core scheduling. Expected to go away on Linux
with `exclude_kernel`, not shown. Wall time under load: H render 577 s (quiet 346 s).

## Slowdown vs normal Reassure (wall time per suite, includes Jest start and module loading)

H vs A: render 346 s vs 184 s = **1.9x**; perf-local 88 s vs 61 s = **1.45x**. B is the same speed as A.

## Detection

All arm H, base and head alternating, medians of the runs, compared with each side's own run-to-run band.

| change | how | tests | result |
|---|---|---|---|
| Expensify/App #103982 (option cache hits) | scratch detached worktrees at `a4da75f5a67` (base) and `3912108eed6` (merge), 4 + 4 runs; today's `node_modules` needed a stub for the removed `@shopify/react-native-skia` | `OptionsListChatPreview` (5), `OptionsListUtils` (10) perf-local | **no change**: `getValidOptions with chat previews and a wider result cap` 3107.13 vs 3107.12 (-0.000%); all 15 tests median 0.005%, max 0.58% (inside their band). The Hermes prototype's -2.43% is not reproduced in Jest. The PR's App-side changes are in `activeSpans` (logging now behind `__DEV__`, and Jest runs with `__DEV__ = true`), selectors and two components, none of which these tests appear to call; why Hermes saw -2.43% was not looked into. Not a counter problem: these tests are steady to 0.01%. |
| Expensify/App #104376 (accented-name sort keys) | its `src` diff reverse-applied in this worktree, 4 + 4 runs | 5 `SidebarLinks*` render files (14 tests), `SidebarUtils` perf-local (3) | **no change**: max 0.20% render, 0.10% perf-local. Expected: test names are ASCII and `normalizeAccents` returns early for ASCII; no perf-local test calls the LHN sort. |
| Synthetic: `normalizeAccents` without its ASCII early return | `toggleAsciiFastPath.mjs`, 3 + 3 runs | `OptionsListUtils`, `SidebarUtils` perf-local; `SidebarLinks`, `SidebarLinksRowWrites`, `SearchRouter` render | **detected**: `filterAndOrderOptions with multi-word search` +8.91% (bands 0.19% / 0.28%), `getFilteredOptions with search value` +8.70% (0.40% / 0.57%), `SearchRouter ... typing into the full router` +0.50% (0.02% / 0.08%). The 17 other tests moved 0.26% or less. |

So a real change shows up far outside the same-code band, down to +0.5% on a steady render test. Neither real PR
picked for the check changes work that Jest runs, so neither can show the ~-2% / +3% seen elsewhere.

## Pass / fail (macOS laptop)

| bar | result |
|---|---|
| Arm C (as specified) same-code: median worst diff < 0.5%, p95 < 1%, nothing over 1% | **FAIL**. Render: median dev 0.55%, p95 1.70%, 14/47 tests pair > 1%. perf-local: median dev 10.7%, p95 62%. |
| Best arm H, render suite (47 `measureRenders`-style tests) | **PASS**: median dev 0.12%, p95 dev 0.55%, max pair 0.94%, 47/47 under 1%. |
| Best arm H, perf-local suite (83 `measureFunction` tests) | **FAIL** on the tail: median dev 0.13% (ok), p95 3.5%, 15/83 tests pair >= 1% (max 20%). Mostly tests under 1M instructions and bimodal runs. |
| Unchanged under CPU load | **FAIL on macOS**: H render 4/47 and perf-local 5/83 moved > 1% (max +5.8%). Median 0.09%. Time arm moved 71-98% median. Linux not tested. |
| #103982 shows ~-2% clearly outside noise | **FAIL / not reproduced**: 0.00% change in Jest (see Detection). A synthetic regression was detected cleanly instead (+8.7%, +8.9%, +0.5%). |
| Most `measureRenders` tests run unchanged | **PASS**: 47/47 tests in the 18 files run, in every arm incl. jitless, render counts identical. 5 render files ran in arm A only; `SidebarLinksWritePath` also ran in H during the detection check. |

## Surprises and limits

- `--jitless` breaks two things in this Jest setup, both fixed in the spike without touching `node_modules`: Node's
  built-in TS stripping (WASM) for `jest/*.ts`, and jest-runtime's `es-module-lexer` (WASM). A Babel transform-cache
  miss also needs WASM (Hermes parser), so a jitless run needs a cache filled by a normal run first.
- The laptop went to sleep during the first runs, which made single files look 5-15x slower. All later runs were under
  `caffeinate -is`.
- `--predictable` alone makes things worse on perf-local than default V8 (single-threaded GC is counted).
- Reassure's outlier removal and 10-run mean add noise on top of a steady counter.

## Recommendation

**Viable for render tests, not yet for the whole suite, and macOS is not the place to gate.**

- The clock swap itself works and needs no test changes: Reassure + RNTL + React Profiler report instructions, and
  2x work reads as 2.00x. With arm H flags (`--jitless --single-threaded --predictable --no-incremental-marking
  --hash-seed=1 --random-seed=1`) the existing render tests are steady to < 1% (median 0.18% pair) on a quiet Mac, vs
  5% median / 15% p95 for today's time-based Reassure. Cost: 1.9x wall time on render, 1.45x on perf-local.
- Not ready: small `measureFunction` tests (tail up to 20%), load sensitivity on macOS (kernel instructions are
  counted), and Reassure's mean-after-outlier-removal adds a few % on borderline runs.

Next steps, in order:
1. Run the Linux workflow draft (`instructionClockStudy.yml`) on Blacksmith: arm H with `perf_event_open`
   (`exclude_kernel`). That answers load sensitivity and gives the CI noise band. Expect better than macOS.
2. Gate only on tests above a size floor (e.g. >= 1M instructions) and/or require an absolute delta; report the
   rest without failing.
3. Ask Reassure for small hooks instead of a fork: (a) a pluggable clock (`configure({now})` or env) so the swap is
   not a `perf_hooks` monkeypatch, (b) a way to pass extra node flags from the CLI (most V8 flags are refused in
   `NODE_OPTIONS`), (c) an option to turn off outlier removal or compare medians, (d) `global.gc()` before each
   `measureFunction` run like `measureRenders` does.
4. Ship the two jitless workarounds properly (prebuilt JS for `jest/*.ts`, `es-module-lexer` JS build) or make
   them unnecessary (repo config as `.js`; jest-runtime falls back when WebAssembly is missing).
5. Windows: skip, or run Windows only for correctness; no unprivileged instruction counter exists.

## #103982 follow-up (2026-12-09)

Question: the Hermes-CLI tool (Nov-19 "lead 2", `origin/eliran/3217-reassure-noise-study:tests/perf-local/icount/`) showed
`getValidOptions with chat previews and a wider result cap` -2.43% and `empty search term with selected options` -1.70%
for #103982; Jest arm H showed 0.00%. Which one is wrong?

**Answer: the old Hermes number is wrong. It is an artifact of how that tool picks the call count, not a code change. Jest + instruction clock is right, and this is not a blind spot of the method.**

### 1. Commits and test files are not the cause

- Merge `3912108eed6`, first parent `a4da75f5a67`. The old driver (`lead2.sh`, recovered from the Nov-19 session log)
  used exactly `$merge^1` vs `$merge`, so both tools compared the same two commits.
- `tests/perf-local/OptionsListChatPreview.perf-local.ts` and `OptionsListUtils.perf-local.ts` are byte-identical in
  `cc11655` (PR merge-base), `a4da75f5a67`, PR head `a6e4cc1` and `3912108eed6` (blobs `cd84a2ea`, `1333d356`).
  "Each tree its own test file" made no difference.
- `git diff a4da75f5a67 3912108eed6 -- src/libs/OptionsListUtils` is one type change (`Readonly<Record<...>>`). The
  rest of the PR is `activeSpans` (logging behind `__DEV__`), `selectors/ReportMetaData` (memoized
  `pendingDeleteMemberAccountIDsByReportIDSelector`), `selectors/Modal`, `ProductTrainingContext`, `ThreeDotsMenu`.

### 2. The changed code does not run in these tests

Temporary probes (file append on every call) in `startSpan`, `endSpan`, `cancelSpan` and
`pendingDeleteMemberAccountIDsByReportIDSelector`, in scratch worktrees at base and merge, then both perf-local files
under Jest (arm A, all 15 tests passed): **0 calls on base, 0 calls on head.** The PR's work is in selectors read by
components through `useOnyx` and in components; `getValidOptions` / `createFilteredOptionList` get their inputs
straight from the test. Probes reverted before the measured runs.

### 3. Jest, all arms, base vs head (3 interleaved repeats per tree, 15 tests)

| arm | \|change\| median | max | tests > 1% | `...wider result cap` | `empty search term with selected options` |
|---|---|---|---|---|---|
| A time | 3.3% | 12.4% | 15 / 15 (noise: same-side pair% up to 270%) | -8.5% | +11.4% |
| B instructions, JIT | 0.19% | 0.87% | 0 | +0.31% (pair 1.4% / 1.1%) | -0.19% |
| H instructions | 0.05% | 0.75% | 0 | 3108.27 vs 3107.45 = **-0.03%** (pair 0.18% / 0.04%) | -0.42% (pair 0.78% / 0.80%) |

Neither the time arm nor either instruction arm shows the -2.4%. Time is too noisy to say anything; B and H agree on ~0.

### 4. Hermes CLI, old tool, same two commits, rerun today

Rebuilt Hermes CLI and `hermesc` from tag `hermes-v250829098.0.14` (`-DHERMES_ENABLE_INTL=ON`); today's
`node_modules` ships `hermes-v260318099.0.5`, whose `hermesc` bytecode (v99) the old CLI (v98) cannot load, so the
tag's own `hermesc` was used. `/usr/bin/time -l`, 4 repeats, base then head, as on Nov-19.

How the old tool measures: per test, a calibration run counts how many calls fit in **200 ms of wall time**, and that
count N is then pinned for the counted runs **of that side only**. Result = (instructions(full N calls) -
instructions(0 calls)) / N. No warmup call. So base and head can get different N, and the per-call value depends on N.

| run | `...wider result cap` calls base/head | change | other tests |
|---|---|---|---|
| calibrated (as Nov-19) | 3 / 3 | -0.38% | changes only where N differed: `filterAndOrderOptions` 5/6 calls +1.84%, `empty search term` 59/58 -1.49% |
| N pinned to 4 on both sides | 4 / 4 | **-0.01%** | all 15 within -0.6% .. +0.1%, except `createFilteredOptionList with participant reports` -1.26% (its own noise 5.3% / 3.2%) |
| **same code (base tree), N=3 vs N=4** | 3 / 4 | **-2.43%** (1060.6M -> 1034.8M per call) | head tree: -2.07%. `getSearchOptions` 32 vs 4 calls: +16%; `empty search term` 59 vs 4: -3.6% |

So on the *same* code, going from 3 to 4 calls reproduces the Nov-19 -2.43% exactly. Why: this test keeps the
alternate-text cache warm between calls, so the first call is a cold miss (cold variant ~1.256G per call) and the rest
are hits; with no warmup, per call = (cold + (N-1) x warm) / N, which falls as N grows. Other tests move with N too
(GC heap growth, one-off setup). The Nov-19 call counts were not kept (the scratchpad is gone), but fitting the Nov-19 numbers to
(cold + (N-1) x warm) / N, base 3 / head 4 fits within ~0.2% and 2/3 or 4/5 do not, so most likely base got 3 calls and head 4. `empty search term` -1.70% is the same effect (59/58 today gives
-1.49% on identical work).

### Conclusion

- **Cause:** a flaw in the old Hermes tool. Its call count is calibrated on wall time separately per side, and it has
  no warmup, so a different N between base and head changes the per-call number even when the code is identical. With N
  pinned, #103982 is -0.01% on Hermes too. The PR does not change any work these two perf-local files do.
- **Jest + instruction clock is not blind here.** Reassure runs a fixed 1 warmup + 10 measured runs per test on both
  sides, so this artifact cannot happen. H agrees with B, and with pinned-N Hermes, on ~0.
- **Fix the old lead-2 conclusion:** #103982 was the only one of 7 PRs that "showed a clear change". With this artifact
  removed it shows nothing either, so 7 of 7 show no change, and none of the real PRs picked so far tests detection. The
  synthetic `normalizeAccents` regression (+8.9%, +8.7%, +0.5%) is still the only detection proof. A real PR that
  changes work in a covered hot path is still needed.
- **Real limits of the Jest method this PR points at (coverage, not the clock):** (1) Jest runs with `__DEV__: true`
  (`jest.config.js` globals), so changes behind `if (__DEV__)`, like this PR's logging cut, can never show up in Jest,
  while the Hermes bundle had `__DEV__ = false`. (2) This PR's gains are in `useOnyx` selectors and component
  re-renders (`ProductTrainingContext`, `ThreeDotsMenu`); only a render test of those components could show them,
  and none of the perf-local files render anything.
- The pass/fail row "#103982 shows ~-2% clearly outside noise" above should read **not applicable** (no real change to
  find), not FAIL.

Data: Jest `.perf` files and Hermes CSVs/logs are in the session scratchpad
(`.../fe341eac-cc25-491c-94fc-5a4aeaa8fad3/scratchpad/keep/`); temporary, may be cleared. Scratch worktrees removed.

## Quantized jumps on CI (2026-12-10)

Question: on GitHub `ubuntu-24.04-arm` (run 48500037933, arm H, 6 repeats x 3 runners) almost all remaining render
noise is in two files, and the values jump between a few fixed levels. Why, and what makes it deterministic?

**Answer: both files have the same cause. A V8 scavenge (young-generation GC) lands inside the measured run, and V8
runs the scavenge as a job that either a Node platform worker thread or the main thread picks up first. The thread
counter only sees main-thread work, so the same scavenge counts as ~1M instructions (worker did it) or as its full
cost (main thread did it): +15-30M in `ReplaceOptimisticAgentWithActualAgent`, +87M in `MoneyRequestReportActionsList`.
Which thread wins is a scheduling race, so it depends on CPU load, not on the code.** `--single-threaded` does not stop
this: the job is still posted to Node's platform workers.

### What CI shows (per run, not per test mean)

- `MoneyRequestReportActionsList`: every single run is one of two levels. "unrelated report receives new actions"
  1073-1078 or 1163-1168; "transaction under the report changes" 1237-1242 or 1320-1325; "new report action arrives"
  1329-1337 or 1405-1414; "unrelated report gets a violation" 1073-1078 or 1164-1169. Reassure's mean then lands on
  1075 / 1120 / 1165 depending on how many of the 10 runs are high and what its outlier removal drops. The two mount-only
  tests (no update after mount) never jump. Render counts are the same in every run.
- `ReplaceOptimisticAgentWithActualAgent` "2 participants": runs read 171.3-171.4 (no GC in the window),
  172.3-173 (a scavenge in the window, done by a worker), or 186-206 (scavenge done by the main thread).

### Reproduced on the Mac

Arm H, both files, 6 runs quiet vs 6 runs with all 12 cores busy (`yes > /dev/null` x 12). "High" = a run in the upper level.

| | high runs | worst pair% (test) |
|---|---|---|
| quiet | 0 / 360 | 0.24% |
| loaded | 78 / 360 (14-18 of 60 per noisy test) | 11.2% (`2 participants, orphan repair: true`), 4.5% (violation), 3.5% (transaction), 2.2% (new action), 1.5% (`20 participants`) |

Same jump sizes as on CI: +87-95M on the render tests, +15-30M on the async test. A quiet Mac almost always has an idle
core, so a worker grabs the job first; under load (or on a 4-vCPU runner) the main thread sometimes gets there first.

### Evidence, step by step

All with temporary instrumentation, reverted afterwards.

1. **Not list virtualization (hypothesis 1).** Per-commit log (a `React.Profiler` inside the wrapper) for "transaction
   under the report changes": every run has the same 12 commits in the same order; only one `nested-update` commit
   moves, 428-434 vs 513-519. A counter in `MoneyRequestReportUnifiedList`'s `renderItem` gives 14 rows in that commit
   in both levels, and a fake React DevTools hook shows the same 2529 fibers rendered. Per-component `selfBaseDuration`
   high vs low: in one batch all +87M sat in `ReportActionItem`, in the next batch in none of the components. Work that
   moves between components from batch to batch is not app code; it is something V8 does in the middle of the render.
2. **Not timers or callbacks in the `measureAsyncFunction` window (hypothesis 2).** The measured function only uses
   microtasks (`Promise.all` of resolved promises, mocked `runAfterTransitions`), so no timer or I/O callback can run
   inside it. Counter reads at sub-points: the synchronous mapping callback is 0.64M every run; the whole extra is
   inside the scan callback (171.9 vs 187-200).
3. **Not `Date`/`setTimeout` (hypothesis 3).** Jest runs with modern fake timers globally, so `Date` and timers only
   move when the test advances them. Nothing time-based was found on these paths.
4. **It is the scavenge, and which thread runs it.** `--trace-gc`: every high run has an "allocation failure"
   scavenge in the window, at the same place as in low runs (render: always one scavenge inside the big commit).
   A scratch addon with V8 GC prologue/epilogue callbacks that reads the same thread counter:
   - async test, 198 loaded runs: work outside GC is 172.2-173.0 in every run. In-window GC is 0.6-1.0M in low runs
     and 15.1-30.4M in high runs.
   - render test: GC inside the big commit is 0.9-1.0M in low runs and 86.5-87.8M in high runs (the whole jump).
   - `--trace-gc-nvp` for those scavenges: low runs have `background.scavenge.parallel` > 0 and main
     `scavenge.parallel` = 0; high runs the opposite (16 of 16 high = main thread, 29 of 29 low = worker). Pause
     times and promoted/survived bytes are the same in both, so it is the same work done by a different thread.
5. **Flags that do not fix it** (loaded runs or a micro-test): `--no-memory-reducer`, `--no-flush-bytecode`,
   `--single-threaded-gc`, `--no-parallel-scavenge`, `--v8-pool-size=1` (the scavenge job still runs on a worker).
   `--predictable-gc-schedule` makes it worse (7-11 of 20 runs high): it keeps the young generation small, so more
   scavenges land in measured code.

### Fix

Keep scavenges out of measured runs: start every run with an empty young generation that is big enough for one run.

1. Runner: fixed 128 MB semi-space, `--min-semi-space-size=128 --max-semi-space-size=128` (new arm **J** in
   `run.mjs`). `measureRenders` already calls `global.gc()` after every run, so each run starts empty and does not fill
   128 MB: 1 of 1376 render commits had a GC (the warmup), vs one scavenge per run before. Both flags must be on the node
   command line: `--min-semi-space-size` is refused in `NODE_OPTIONS`, and `--max-semi-space-size` alone starts at 1 MB
   and grows, so scavenges stay.
2. Test: `measureFunction` / `measureAsyncFunction` do not GC between runs, so `ReplaceOptimisticAgentWithActualAgent`
   gets `global.gc?.()` at the end of its `beforeEach` (outside the measured window). With arm H alone this already
   removes every in-window GC for "2 participants" (0 of 66 windows); "20 participants" allocates more than the default
   young generation and needs J as well (H: 66 of 66 windows still had one scavenge; J: 0 of 66).

Before (H, test unchanged) vs after (J + test change), same two files, 6 runs each:

| | high runs | median pair% | p95 pair% | max pair% |
|---|---|---|---|---|
| quiet, before | 0 / 360 | 0.04% | 0.17% | 0.24% |
| quiet, after | 0 / 360 | 0.54% | 1.11% | 1.29% |
| quiet, after, without run 5 | 0 / 300 | 0.06% | 0.20% | 0.26% |
| loaded, before | 78 / 360 | 1.13% | 8.19% | 11.18% |
| **loaded, after** | **0 / 360** | 0.26% | 0.82% | 0.94% |

The "quiet, after" batch was not quiet: another job on the shared laptop pushed the load average to 22-70 during it
(run 5 took 66 s instead of 41 s). Run 5 moved every test up by +0.5% to +1.2% smoothly: macOS counting kernel
instructions, as in the earlier load check, not a level jump. No run of any batch after the fix is in the high level.
Wall time per file alone, H vs J: 29.6 vs 29.2 s and 10.1 vs 10.0 s, so the bigger young generation costs no time.
Memory use was not measured (expect up to a few hundred MB more RSS).

The test diff (uncommitted in this worktree):

```diff
--- a/tests/perf-test/ReplaceOptimisticAgentWithActualAgent.perf-test.ts
+++ b/tests/perf-test/ReplaceOptimisticAgentWithActualAgent.perf-test.ts
@@ -102,6 +102,8 @@ describe('retained agent mappings on startup', () => {
                     require<typeof ReplacementModule>('@libs/actions/replaceOptimisticAgentWithActualAgent');
+                    // Start each sample with an empty young generation, so no scavenge (run by whichever thread gets it) lands in it.
+                    global.gc?.();
                 },
```

### Where the fix belongs

- **Fixed young generation: in the runner, i.e. Reassure.** It applies to every test, and it is a node command-line
  flag that `NODE_OPTIONS` refuses, so it needs the "extra node flags" hook from next step 3(b), or an Expensify perf
  script that spawns node itself (like `run.mjs`). Not a test change.
- **GC before each sample: a general Reassure option** ("settle the heap before each run"): `measureFunction` and
  `measureAsyncFunction` should call `global.gc({type: 'minor'})` before every run. **Not a full `gc()`**: on CI that
  made perf-local worse and ~10x slower (see "CI on GitHub Arm", arm J). Until Reassure has it, Expensify can add it per test in `beforeEach`, as above, for any
  `measureFunction` / `measureAsyncFunction` test that allocates a lot.
- **Not in the clock.** Counting all threads of the process would count the worker's scavenge too, but also every
  other helper and libuv thread (more noise), and on Linux it needs one counter per thread. Keeping GC out of the
  measured runs is simpler and makes the number mean "work the code did", which is what the main-thread counter
  already reported in every run that the worker won.

### Limits and follow-ups

- 128 MB fits these two files. A test whose single run allocates more would still scavenge inside a run. A guard would
  catch it: the clock addon can also count GCs (V8 GC callbacks, as in the scratch addon here), so the runner can flag a
  run that had a GC inside it.
- Not run on Linux CI here (nothing pushed). Next: rerun `instructionClockStudy.yml` with arm J and the test change.
  The mechanism does not depend on the OS (V8 job + Node platform workers, thread counter on both), and the CI jump
  sizes match the Mac main-thread scavenge cost.
- Most likely the same cause, not checked: the bimodal perf-local tests above (e.g. `reportAttributes ... one changed DM
  on 5k reports`, 19.03 or 20.8 per run), since `measureFunction` does not GC between runs either.

## CI on GitHub Arm (2026-12-10 to 2026-12-14)

Runner `ubuntu-24.04-arm` (Azure Cobalt 100, 4 vCPU, kernel 7.0 azure, Node 26.12.1), 3 jobs in parallel, same subsets
as above, arms interleaved per repeat, 4-6 repeats per job (the noise step has a 230 min limit; slower runners stop at
4-5). The counter works there (`armv8_pmuv3_0`, user-only, `exclude_idle` unsupported so not set). Blacksmith x64
microVMs show the PMU but count 0 since late November; Blacksmith Arm and GitHub x64 have no PMU.

| run | arms | artifacts |
|---|---|---|
| 48500037933 (Dec-10) | A, B, H | first Arm run |
| 48599007443 (Dec-10) | A, H, J | J = fixed young generation + full `gc()` |
| 49256590651 (Dec-14) | H, K, L | K = minor `gc()`, L = no `gc()` |

Same-code noise per test (spread of per-run medians across repeats), range over the 3 runners:

| arm | render p95 | render max | perf-local p95 (1M+ instructions) | perf-local wall vs H |
|---|---|---|---|---|
| A (time) | 9.6-15.9% | 21-29% | 6.7-14.6% | 0.7x |
| H | 0.58-5.98% | 1.0-10.6% | 1.1-1.6% | 1x |
| J | 0.29-0.65% | 0.9-1.2% | 2.1-3.4% (all tests: p95 13-45%, max 780%) | 9-11x |
| **K** | **0.37-0.70%** | **0.9-1.2%** | **0.67-2.6%** | 1x |
| L | 0.36-1.13% | 0.9-1.8% | 0.98-1.3% | 1x |

- **The fixed young generation fixes render on Linux.** H's render tail depends on the runner (runner 3: 0.58% p95,
  runners 1-2: 5-6%), because it comes from which thread picks up a scavenge. K and L are steady on all three runners,
  at no wall-time cost.
- **A full `gc()` per run is harmful.** Every perf-local count went up 0.3-0.9M and tiny tests flip between values
  (`getWorkspaceIcon`: 0.029 or 0.24-0.34): a full GC drops bytecode and inline caches, so every run starts cold. The
  Mac did not show this on a 4-file check.
- **perf-local still has a tail with any arm.** Left over: large tests (`pushTransactionViolationsOnyxData` 1.7G,
  `getReportsToDisplayInLHN` on 15k reports 3.5G, `getSearchOptions` with isSearching) move 3-9%. Not checked; most
  likely an old-generation GC inside a run, which the young-generation fix cannot catch. A runner warning for "this run
  contained a major GC" would show it.
- **Detection (arm K, 3 alternating fast/slow loops per runner):** OptionsListUtils search tests +7.3% to +8.7%,
  SearchRouter typing +0.42% to +0.48% (same-code spread of those tests 0.05%).
- **Threshold that would work today:** ~2% for render tests, ~5% for function tests, with a floor for tests under 1M
  instructions.

## Arm M: no `--jitless` (2026-12-15 to 2026-12-16)

`--jitless` turns WebAssembly off, which breaks plain Jest setups: Node's type stripping for `.ts` config files,
`es-module-lexer`, and Babel's Hermes parser on a transform-cache miss. Arm M keeps every K fix but replaces `--jitless`
with `--no-opt --no-maglev --no-sparkplug` (JS stays in the Ignition interpreter; WebAssembly still compiles), and
runs with the repo's own `.ts` Jest files (`ICOUNT_PLAIN_JEST=1`, no `.gen` copies, no lexer swap).

- **Cold cache:** Mac, `--no-cache`: K aborts (`ReferenceError: WebAssembly is not defined`, from `flow-parser`'s WASM
  build), M passes. On CI the warm-up ran M on a cold cache and passed. K then failed every run in that study: Jest
  keys the transform cache by config, so M's warm cache did not cover K's config, and K hit the WASM parser again.
  That is the fragility `--jitless` brings.
- **Mac, 3 repeats:** render p95 pair 0.59% / max 0.84% (K 0.28% / 1.08%); perf-local 1M+ p95 1.70% (K 1.65%).
- **CI run 49525708989, 3 runners x 6 repeats, all green:**

| runner | render p95 dev | render max dev | perf-local 1M+ p95 dev | render wall |
|---|---|---|---|---|
| 1 | 0.44% | 1.00% | 1.07% | 930 s |
| 2 | 0.38% | 0.77% | 1.11% | 652 s (K on this runner type: ~520 s) |
| 3 | 0.61% | 1.26% | 0.79% | 923 s |

- **Detection (M, 3 alternating loops per runner):** OptionsListUtils search tests +14.0% to +16.2%, SearchRouter typing
  +0.74% to +0.78% (same-code spread of that test ~0.06%). Larger relative changes than K because regular expressions
  are compiled under M and interpreted under `--jitless`, so the rest of the test is cheaper.
- **Cost:** render wall ~1.25x K, ~2.2x normal Reassure time mode.

**Pick: M.** What Reassure would need is only node flags (no `--jitless`), the clock, and a minor GC before each
function run.

