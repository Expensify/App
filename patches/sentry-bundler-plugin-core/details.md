# `@sentry/bundler-plugin-core` patches

### [@sentry+bundler-plugin-core+5.2.0+001+keep-one-stack-frame.patch](@sentry+bundler-plugin-core+5.2.0+001+keep-one-stack-frame.patch)

- Reason: The plugin adds a small block to the top of every web chunk. The block reads `new Error().stack` to learn the chunk's URL, so that Sentry can match the chunk to its source map and tell our code from injected scripts. The full stack also includes the chunk's top-level code. To give that frame a line number, V8 (Chrome, Edge) parses the whole chunk again on the main thread, also when it runs the chunk from its code cache. The patch keeps only the first frame while the block runs, and restores `Error.stackTraceLimit` afterwards, also when the block throws. Sentry reads only the first frame that has a URL, so debug IDs and the application key work as before.
- Upstream PR/issue: https://github.com/getsentry/sentry-javascript/issues/27977. Upstream fix: https://github.com/getsentry/sentry-javascript/pull/27990 (open). The newest release, `@sentry/bundler-plugins` 11.29.0, still has the full-stack block (`packages/bundler-plugins/src/core/utils.ts`). Remove this patch when we upgrade to a release that includes the upstream PR. If we upgrade before that, move the patch there.
- E/App issue: https://github.com/Expensify/App/issues/111429
- PR Introducing Patch: https://github.com/Expensify/App/pull/111154
