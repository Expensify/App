# `@rock-js/plugin-repack` patches

### [@rock-js+plugin-repack+0.13.4+001+use-repack-commands.patch](@rock-js+plugin-repack+0.13.4+001+use-repack-commands.patch)

- Reason:

    ```
    Rock imports Re.Pack's deprecated Rspack entry point, which logs a warning
    on startup. Use the supported commands entry point and keep both bundle and
    start bound to Rspack. Remove this patch when App upgrades to a Rock release
    that includes the upstream fix.
    ```

- Upstream PR/issue: https://github.com/callstackincubator/rock/pull/747
- E/App issue: https://github.com/Expensify/App/issues/110881
- PR Introducing Patch: https://github.com/Expensify/App/pull/110883
