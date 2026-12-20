# `canvas-size` patches

### [canvas-size+1.2.6+001+fix-worker-cleanup-and-fallback.patch](canvas-size+1.2.6+001+fix-worker-cleanup-and-fallback.patch)

- Reason:

    ```
    PDF previews measure the maximum canvas area in a worker to keep the UI responsive.
    In version 1.2.6, requests started in the same millisecond can overwrite each other's
    callbacks. A worker failure can also leave the measurement pending.

    The patch keeps callbacks local to each worker, terminates workers after use, and
    releases timers and blob URLs. If the worker cannot start, fails or times out,
    the measurement falls back to a DOM canvas. Both distribution formats need the fix.
    ```

- Upstream PR/issue: No upstream report was found for the callback collisions and worker cleanup in 1.2.6. Remove this patch once an upstream release handles concurrent probes, cleanup and failure recovery.
- E/App issue: https://github.com/Expensify/App/issues/110111
- PR introducing patch: https://github.com/Expensify/App/pull/109795
