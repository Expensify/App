# `@react-native-community/netinfo` patches

### [@react-native-community+netinfo+12.1.2+001+fix-web-online-events.patch](@react-native-community+netinfo+12.1.2+001+fix-web-online-events.patch)

- Reason:

    ```
    On web, NetInfo only listens to `navigator.connection` `change` events when that API exists (Chrome), and ignores window `online`/`offline`.
    Chrome can fire `change` before `navigator.onLine` flips back to true when the network returns, so NetInfo reports `isConnected: false`
    and never hears about the reconnect. The App then stays offline until the page is reloaded. This patch also listens to window
    `online`/`offline` when `navigator.connection` exists, so the final `navigator.onLine` value is always reported.
    ```

- Upstream PR/issue: https://github.com/react-native-netinfo/react-native-netinfo/pull/817 (issue: https://github.com/react-native-netinfo/react-native-netinfo/issues/756)
- E/App issue: https://github.com/Expensify/App/issues/107620
- PR introducing patch: https://github.com/Expensify/App/pull/108127

### [@react-native-community+netinfo+12.1.2+002+invalidate-on-android.patch](@react-native-community+netinfo+12.1.2+002+invalidate-on-android.patch)

- Reason:

    ```
    On Android with the new architecture, the library's module only overrides `onCatalystInstanceDestroy()`, which React Native no
    longer calls (it calls `invalidate()`). So the module never unregisters its network callback when the React instance is destroyed.
    This patch overrides `invalidate()` instead, which is what our TurboModule patch for 11.4.1 did before the bump to 12.1.2.
    ```

- Upstream PR/issue: TODO (existing issue: https://github.com/react-native-netinfo/react-native-netinfo/issues/771)
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: TODO
