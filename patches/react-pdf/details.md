# `react-pdf` patches

### [react-pdf+10.3.0+001+release-canvas-on-unmount.patch](react-pdf+10.3.0+001+release-canvas-on-unmount.patch)

- Reason:

    ```
    `Canvas` releases the memory of a drawn page by setting the canvas width and height to 0 in an effect cleanup.
    The cleanup read the canvas from a ref that React has already cleared by the time a component unmounts, so the
    canvas was never emptied and every PDF viewed on web kept its memory until the tab was closed. The patch reads
    the canvas when the effect runs, so the cleanup can still empty it. It stays a `useEffect` because a layout
    effect is also cleaned up when `react-freeze` hides a background tab, which would leave the PDF blank.
    ```

- Upstream PR/issue: https://github.com/wojtekmaj/react-pdf/issues/2030 (closed as stale, still present in 11.1.0)
- E/App issue: https://github.com/Expensify/App/issues/110876
- PR introducing patch: https://github.com/Expensify/App/pull/110884
