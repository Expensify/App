# `react-native-svg` patches

### [react-native-svg+15.16.2+001+web-style-prop.patch](react-native-svg+15.16.2+001+web-style-prop.patch)

- Reason:

    ```
    The web `BaseProps` type declares `style?: Iterable<unknown>`, so a plain style object doesn't compile on web.
    The web runtime (`lib/resolve.js`) accepts both a style object and an array, so the type is only too narrow.
    The patch types `style` as `unknown`, which leaves each element's own `style` type in charge.
    ```

- Upstream PR/issue: 🛑, upstream PR to be opened.
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/105816
