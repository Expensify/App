# `react-native-nitro-fetch` patches

### [react-native-nitro-fetch+1.6.2+001+redirect-accepts-url.patch](react-native-nitro-fetch+1.6.2+001+redirect-accepts-url.patch)

- Reason:

    ```
    `Response.redirect()` only accepts a string, while the standard signature (and React Native's global `Response`
    type) accepts `string | URL`. That makes `globalThis.Response = NitroResponse` fail to typecheck once native code
    no longer sees the DOM types. The patch accepts `string | URL` and converts it with `String(url)` before setting
    the `location` header.
    ```

- Upstream PR/issue: https://github.com/margelo/react-native-nitro-fetch/pull/370
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/105816

### [react-native-nitro-fetch+1.6.2+003+web-token-refresh-config.patch](react-native-nitro-fetch+1.6.2+003+web-token-refresh-config.patch)

- Reason:

    ```
    The web entry declares its own copy of `TokenRefreshConfig`, which is missing fields the native type has
    (`bodyMappings`, `formDataMappings`, `textHeader`, `onFailure` and others). Code that builds a config for native
    fails to type-check against the web typings. The patch makes the web entry re-export the `TokenRefreshConfig`
    type from `tokenRefresh`, so both platforms share one definition.
    ```

- Upstream PR/issue: https://github.com/margelo/react-native-nitro-fetch/pull/371
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/107739
