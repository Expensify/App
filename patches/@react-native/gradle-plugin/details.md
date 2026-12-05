# `@react-native/gradle-plugin` patches

### [@react-native+gradle-plugin+0.88.1+001+release-project-lock-while-bundling.patch](@react-native+gradle-plugin+0.88.1+001+release-project-lock-while-bundling.patch)

- Reason:

    ```text
    The Android release bundle task holds the Gradle project lock during the
    external bundler, Hermes and source-map processes. Submitting that sequence
    as one no-isolation Gradle work item lets independent native tasks in the
    same project run while Gradle waits for the bundle outputs. The worker
    resolves Hermes only after bundling and keeps the original output paths.
    ```

- Upstream PR/issue: Not opened yet; the build scheduling change is being validated on Hybrid Adhoc.
- E/App issue: Not assigned yet.
- PR introducing patch: https://github.com/Expensify/App/pull/108985
