# `canvas-size` patches

### [canvas-size+1.2.6+001+fix-worker-cleanup-and-fallback.patch](canvas-size+1.2.6+001+fix-worker-cleanup-and-fallback.patch)

- Reason:

    ```
    PDF previews measure the maximum canvas area in a worker to keep the UI responsive.
    In version 1.2.6, requests started in the same millisecond can overwrite each other's
    callbacks. A worker failure can also leave the measurement pending.

    The patch keeps callbacks local to each worker, terminates workers after use, and
    releases timers and blob URLs. If the worker cannot start, fails or times out,
    the measurement falls back to a DOM canvas and reports the reason to the app.
    Both distribution formats need the fix.

    Version 2.0.0 fixes the job ID collision but still needs worker cleanup and fallback.
    It also passes a result object to callbacks instead of the positional width and height
    used by our existing probes. Patching 1.2.6 keeps that API and avoids a major upgrade
    that would still require a patch.
    ```

- Upstream PR/issue: [canvas-size#17](https://github.com/jhildenbiddle/canvas-size/pull/17) reported the job ID collision. Revisit this patch when upstream also handles worker cleanup and failure recovery.
- E/App issue: https://github.com/Expensify/App/issues/110111
- PR introducing patch: https://github.com/Expensify/App/pull/109795
