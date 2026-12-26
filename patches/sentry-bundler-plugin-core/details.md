# `@sentry/bundler-plugin-core` patches

### [@sentry+bundler-plugin-core+5.2.0+001+keep-one-stack-frame.patch](@sentry+bundler-plugin-core+5.2.0+001+keep-one-stack-frame.patch)

- Reason: The plugin adds a small block to the top of every web chunk. The block reads `new Error().stack` to learn the chunk's URL, so that Sentry can match the chunk to its source map and tell our code from injected scripts. The full stack also includes the chunk's top-level code. To give that frame a line number, V8 (Chrome, Edge) parses the whole chunk again on the main thread, each time the chunk is loaded. The patch keeps only the first frame while the block runs, and restores `Error.stackTraceLimit` afterwards, also when the block throws. Sentry reads only the first frame that has a URL, so debug IDs and the application key work as before.
- Upstream PR/issue: not reported yet. The same block is still in the newest version of the plugin, `@sentry/bundler-plugins` 11.29.0 (`packages/bundler-plugins/src/core/utils.ts`), so the patch must move there when we upgrade.
- E/App issue: TBD
- PR Introducing Patch: https://github.com/Expensify/App/pull/111154
