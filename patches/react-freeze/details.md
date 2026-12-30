# `react-freeze` patches

### [react-freeze+1.0.3+001+suspend-with-use-to-stop-retry-loop.patch](react-freeze+1.0.3+001+suspend-with-use-to-stop-retry-loop.patch)

- Reason:

    ```
    Stops a frozen screen from being re-rendered in an endless loop on React 19.1+.

    react-freeze freezes a screen by throwing a promise that only resolves on thaw. Since React 19.1,
    React schedules a retry for a Suspense boundary that is already showing its fallback, expecting the
    promise to ping. A frozen screen never pings, so React keeps claiming the next retry lane and
    committing again. On web this kept a hidden Expensify tab at 100% of one CPU core, about 4,500
    commits a second with no DOM changes (e.g. Home -> Inbox -> Concierge, then switch browser tabs).

    The patch suspends through React's use() with a thenable that never resolves. React schedules no
    retry for a use() suspension in a concurrent render, so the frozen screen stays frozen and idle.
    React 17/18 have no use() and keep throwing the thenable as before. Nothing has to be resolved on
    thaw: unfreezing re-renders the Suspender, which returns its children.
    ```

- Upstream PR/issue: https://github.com/software-mansion/react-freeze/issues/44, same change as https://github.com/software-mansion/react-freeze/pull/46 (open). Remove this patch when a react-freeze release includes it.
- E/App issue: https://github.com/Expensify/App/issues/110814
- PR introducing patch: https://github.com/Expensify/App/pull/110818
