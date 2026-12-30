# `react-native-tab-view` patches

### [react-native-tab-view+4.3.2+001+fix-tab-animation.patch](react-native-tab-view+4.3.2+001+fix-tab-animation.patch)

- Reason: 

    ```
    This patch addresses an issue where the camera in IOURequestStepScan fails to render due to the current position value
    from react-native-tab-view not updating during tab transitions. It explicitly trigger a re-render when the active tab or page changes.
    ```

- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR Introducing Patch: [#39854](https://github.com/Expensify/App/pull/39854)

### [react-native-tab-view+4.3.2+002+fix-glitching-on-initial-load.patch](react-native-tab-view+4.3.2+002+fix-glitching-on-initial-load.patch)

- Reason: 
    ```
    There was a visible glitching on initial load. The glitch was visible because two animated values:
    position and translateX were equal to 0 for a brief moment before changing to a proper value.
    ```

    The 4.3.2 re-port dropped the `lib/typescript/src/PanResponderAdapter.d.ts.map` hunk. It only rewrites a
    source map for declaration files, which nothing at runtime reads, and its base content changed in 4.3.2.
    The `PanResponderAdapter.js` and `.js.map` hunks are carried over unchanged.
- Upstream PR/issue: https://github.com/react-navigation/react-navigation/pull/12627#issuecomment-2945055209
- E/App issue: https://github.com/Expensify/App/issues/62346
- PR Introducing Patch: [#63570](https://github.com/Expensify/App/pull/63570)

### [react-native-tab-view+4.3.2+003+fix-web-onTabSelect-on-mount.patch](react-native-tab-view+4.3.2+003+fix-web-onTabSelect-on-mount.patch)

- Reason: 
    ```
    This patch fixes an issue on web where the `onTabSelect` callback was not being called on initial mount.
    This caused problems in scenarios where the initial tab selection needed to trigger input focus logic.
    ```
- Upstream PR/issue: 🛑 (must merge https://github.com/react-navigation/react-navigation/pull/12627 first)
- E/App issue: https://github.com/Expensify/App/issues/71913#issuecomment-3584103273
- PR Introducing Patch: [#76586](https://github.com/Expensify/App/pull/76586)

### [react-native-tab-view+4.3.2+004+fix-native-onTabSelect-on-mount.patch](react-native-tab-view+4.3.2+004+fix-native-onTabSelect-on-mount.patch)

- Reason:
    ```
    This patch fixes an issue on iOS native where the `onTabSelect` callback was not being called on initial mount
    in the PagerViewAdapter. This mirrors the web fix from patch 003 (PanResponderAdapter) and ensures the input
    field is auto-focused when opening the Start Chat screen on iOS.
    ```
- Upstream PR/issue: 🛑 (must merge https://github.com/react-navigation/react-navigation/pull/12627 first)
- E/App issue: https://github.com/Expensify/App/issues/83010

### [react-native-tab-view+4.3.2+005+fix-pager-scrollleft-91610.patch](react-native-tab-view+4.3.2+005+fix-pager-scrollleft-91610.patch)

- Reason:
    ```
    On web, the pager's overflow:hidden clip container could pick up a stray scrollLeft from the auto-focused
    Search input while the RHP was translated wide. The pager positions its pages with a transform and never
    with scroll, so this leftover scrollLeft shifted the active per-diem page left and clipped the first column
    (e.g. the first letters of country names). This patch pins the pager's scrollLeft to 0 on web.
    ```
- Upstream PR/issue: 🛑
- E/App issue: https://github.com/Expensify/App/issues/91610
- PR Introducing Patch: [#97754](https://github.com/Expensify/App/pull/97754)

### [react-native-tab-view+4.3.2+006+end-web-tab-spring-at-rest.patch](react-native-tab-view+4.3.2+006+end-web-tab-spring-at-rest.patch)

- Reason:
    ```
    On web, the pager (PanResponderAdapter) slides with a spring that has no rest thresholds, so React Native's
    0.001 defaults apply. The slide looks finished after about 0.5s, but the spring keeps moving in sub-pixel steps
    for about another 0.5s before it reports `finished`, and only then is `onTabSelect` called. Start chat focuses
    the Chat/Room input from `onTabSelect`, so the field got focus about 1s after a tab click and keys typed before
    that were lost. This patch adds the rest thresholds that @react-navigation/stack's TransitionIOSSpec uses for
    the same spring (restDisplacementThreshold: 10, restSpeedThreshold: 10), so the spring ends once the slide is
    visually settled. Native uses PagerViewAdapter and is not affected.
    ```
- Upstream PR/issue: https://github.com/react-navigation/react-navigation/pull/13372
- E/App issue: https://github.com/Expensify/App/issues/110667
- PR Introducing Patch: [#110669](https://github.com/Expensify/App/pull/110669)
