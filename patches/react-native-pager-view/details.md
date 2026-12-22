# `react-native-pager-view` patches

### [react-native-pager-view+10.0.3+001+release-closed-pagers-on-android.patch](react-native-pager-view+10.0.3+001+release-closed-pagers-on-android.patch)

- Reason:

    ```
    Jetpack Compose 1.7 adds a focus listener to the window for every page of the pager. When a screen closes, its pager
    is removed while the screen is still animating out, and Compose then leaves that listener behind. The listener keeps
    the pager and its whole closed screen in memory until the activity is destroyed. This patch removes the listener together with
    the page. Compose 1.8 removes it on its own, so drop this patch once the library uses Compose 1.8 or newer.
    ```

- Upstream PR/issue: https://github.com/callstack/react-native-pager-view/issues/1286
- E/App issue: 🛑
- PR Introducing Patch: https://github.com/Expensify/App/pull/110852
