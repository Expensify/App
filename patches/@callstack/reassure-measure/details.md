# `@callstack/reassure-measure` patches

### [@callstack+reassure-measure+1.6.1+001+skip-scenarios-the-run-did-not-select.patch](@callstack+reassure-measure+1.6.1+001+skip-scenarios-the-run-did-not-select.patch)

- Reason:

    ```
    On pull requests, Reassure measures only the perf tests Jest selects for the changed files, but
    reassure-compare reports every baseline scenario missing from the current run as removed, so a
    selective run lists every unselected scenario as "Removed". reassure-measure now records each
    scenario's test file (testPath, relative to the working directory), and reassure-compare reports a
    baseline scenario as removed only when the current run ran its test file or the file no longer
    exists. Results without testPath (written before the patch) compare as before.
    ```

- Applies together with the `@callstack/reassure-compare` patch of the same name. Patches both the CommonJS and ES module builds.
- Upstream PR/issue: Not filed yet. Drop this patch once Reassure ships the equivalent.
- E/App issue: https://github.com/Expensify/App/issues/108421
- PR Introducing Patch: https://github.com/Expensify/App/pull/107158

### [@callstack+reassure-measure+1.6.1+002+collect-garbage-once-per-render-scenario.patch](@callstack+reassure-measure+1.6.1+002+collect-garbage-once-per-render-scenario.patch)

- Reason:

    ```
    Reassure forces a full garbage collection after each render sample. On CI, only render counts are
    gated, and the collection pauses take a substantial share of the run. REASSURE_GC_PER_SCENARIO
    keeps one forced collection after the final sample so each scenario still cleans up before the
    next. Local runs and function benchmarks keep Reassure's default collection behavior.
    ```

- Upstream PR/issue: This flag is specific to App's CI policy of gating render counts.
- E/App issue: https://github.com/Expensify/App/issues/102771 (Reassure CI runtime)
- PR introducing patch: See the pull request associated with this file's change history.
