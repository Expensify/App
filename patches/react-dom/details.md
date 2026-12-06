# `react-dom` patches

### [react-dom+19.3.0+001+fire-onSelect-after-mouseup-outside-root.patch](react-dom+19.3.0+001+fire-onSelect-after-mouseup-outside-root.patch)

- Reason:

    ```
    React stops emitting `onSelect` on `mousedown` and resumes only when a `mouseup`, `contextmenu` or `dragend` reaches the root container.
    When a drag selection is released outside the root (e.g. below the browser window edge), the `mouseup` is dispatched to `<html>`, React never sees it,
    and `onSelect` stays suppressed until the next click inside the app. Inputs that cache the selection from `onSelect` (like the composer's `MarkdownTextInput`)
    then copy, cut, paste and insert text using a stale selection. This patch also listens for `mouseup` on the owner document, next to the existing
    `selectionchange` listener, so `SelectEventPlugin` handles a release outside the root. A release inside a root is still handled only once by the root listener.
    ```

- Upstream PR/issue: https://github.com/facebook/react/issues/26165
- E/App issue: https://github.com/Expensify/App/issues/107116
- PR introducing patch: 🛑 TODO
