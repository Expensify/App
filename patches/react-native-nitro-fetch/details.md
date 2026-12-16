# `react-native-nitro-fetch` patches

### [react-native-nitro-fetch+1.6.2+001+redirect-accepts-url.patch](react-native-nitro-fetch+1.6.2+001+redirect-accepts-url.patch)

- Reason:

    ```
    `Response.redirect()` only accepts a string, while the standard signature (and React Native's global `Response`
    type) accepts `string | URL`. That makes `globalThis.Response = NitroResponse` fail to typecheck once native code
    no longer sees the DOM types. The patch accepts `string | URL` and converts it with `String(url)` before setting
    the `location` header.
    ```

- Upstream PR/issue: 🛑, upstream PR to be opened.
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/105816
