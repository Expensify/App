# `@react-navigation` patches

### @react-navigation+package-name+7+fix-failing-jest-by-disabling-esmodule.patch
#### [@react-navigation+bottom-tabs+7.19.2+001+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+bottom-tabs+7.19.2+001+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+core+7.22.1+001+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+core+7.22.1+001+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+elements+2.9.43+001+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+elements+2.9.43+001+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+material-top-tabs+7.7.2+001+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+material-top-tabs+7.7.2+001+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+native-stack+7.19.2+002+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+native-stack+7.19.2+002+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+native+7.4.1+002+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+native+7.4.1+002+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+routers+7.6.4+001+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+routers+7.6.4+001+fix-failing-jest-by-disabling-esmodule.patch)
#### [@react-navigation+stack+7.11.2+004+fix-failing-jest-by-disabling-esmodule.patch](@react-navigation+stack+7.11.2+004+fix-failing-jest-by-disabling-esmodule.patch)

- Reason: Necessary to run Jest with the obligatory `--experimental-vm-modules` flag. Currently we transpile all the code to `commonjs`, but Jest looks up to individual `package.jsons` to see whether the package is `commonjs` or `ESModule`. That causes a conflict, which can be solved by removing `{"type":"module"}` from `lib/module/package.json`. This might be an issue with Jest, but it would require much more investigation. More: https://github.com/react-navigation/react-navigation/issues/12637
- Upstream PR/issue: https://github.com/react-navigation/react-navigation/issues/12637
- E/App issue: [#62850](https://github.com/Expensify/App/issues/62850)
- PR Introducing Patch: [#64155](https://github.com/Expensify/App/pull/64155)
- PR Updating Patch: N/A

### [@react-navigation+core+7.22.1+002+platform-navigation-stack-types.patch](@react-navigation+core+7.22.1+002+platform-navigation-stack-types.patch)

- Reason: Enables passing custom `ScreenOptions` and adjusts typing to have everything fully type-checked and make sure only the proper (common) platform-specific options are passed
- Upstream PR/issue: N/A
- E/App issue: [#29948](https://github.com/Expensify/App/issues/29948)
- PR Introducing Patch: [#37891](https://github.com/Expensify/App/pull/37891)
- PR Updating Patch: [#64155](https://github.com/Expensify/App/pull/64155), [#98097](https://github.com/Expensify/App/pull/98097), [#101715](https://github.com/Expensify/App/issues/101715)
- Note: Re-ported onto 7.22.1. Every hunk applied without changes.
- Note: Core 7.22.0 made `useNavigationBuilder` return a `render` callback and deprecated the `NavigationContent` output it returned before. Our only builder call site, `createPlatformStackNavigatorComponent` (shared by `createRootStackNavigator`, `createRightModalNavigator`, `createSplitNavigator` and `createSearchFullscreenNavigator`), still uses `NavigationContent`, and the `convertCustomScreenOptions` argument this patch adds has no upstream equivalent, so switch to `render` and re-check both together when `NavigationContent` eventually disappears.

### [@react-navigation+core+7.22.1+003+root-state-not-undefined.patch](@react-navigation+core+7.22.1+003+root-state-not-undefined.patch)

- Reason: Keep `NavigationContainerRef.getRootState()` typed as `NavigationState` instead of `NavigationState | undefined`. Types only, no runtime change: the implementation already returned `undefined` before the container ref mounted in 7.21.12, the type just did not admit it. Around 120 call sites in `src/` alone (plus examples such as `navigationRef.current?.getRootState().routes` in the navigation tests) hand the result straight to helpers that require a state object, and they all run behind the app's readiness gate (`NavigationRoot`'s `onReady`, `navigationRef.isReady()`), so guarding each one is a separate refactor rather than part of an upgrade.
- Upstream PR/issue: https://github.com/react-navigation/react-navigation/commit/4e6eaaac6fad57d09ab5a828484b8ffeb4cfc6e5 (core 7.21.13, "fix return type of getRootState")
- E/App issue: [#101715](https://github.com/Expensify/App/issues/101715)
- PR Introducing Patch: N/A
- Note: Drop this patch once call sites handle the missing state explicitly (a guarded `getRootState()` helper in `src/libs/Navigation` would cover most of them). Until then, calling `getRootState()` before the container mounts logs react-navigation's `NOT_INITIALIZED_ERROR` and returns `undefined` at runtime while the type claims otherwise, same as before the upgrade.

### [@react-navigation+core+7.22.1+004+static-segment-route-matching.patch](@react-navigation+core+7.22.1+004+static-segment-route-matching.patch)

- Reason: `getStateFromPath` runs the regex of every route that shares the URL's first segment, and 446 of the 634 routes in `ROUTES.ts` start with `workspaces/`, so the first workspace page of a session compiles hundreds of regexes on web. This patch skips a route when any of its static segments doesn't match the URL.
- Upstream PR/issue: https://github.com/react-navigation/react-navigation/pull/13348, https://github.com/react-navigation/react-navigation/issues/13347, merged as https://github.com/react-navigation/react-navigation/commit/4e372183cb277ffba2b077c6970c5aaf77254f86 and released in core 7.25.1
- E/App issue: https://github.com/Expensify/App/issues/107027
- PR Introducing Patch: https://github.com/Expensify/App/pull/107026
- Note: This is the upstream commit applied to 7.22.1. Drop this patch when core is upgraded to 7.25.1 or later.

### [@react-navigation+core+7.22.1+005+always-mark-navigator-unmounted.patch](@react-navigation+core+7.22.1+005+always-mark-navigator-unmounted.patch)

- Reason: Always mark a navigator as unmounted, even when its parent no longer holds its state. Otherwise descendant cleanup can write incomplete nested state back into the parent after a preserved right-hand modal unmounts, losing the selected card on repeated back navigation. The ownership guard still controls clearing parent state.
- Upstream PR/issue: N/A. The v8 implementation already marks unmount unconditionally: https://github.com/react-navigation/react-navigation/blob/8a5c8f4040f13f8c6bd07a57f6ef40a7b0aa9b17/packages/core/src/useNavigationBuilder.tsx#L878-L883.
- E/App issue: https://github.com/Expensify/App/issues/110062
- PR Introducing Patch: N/A
- Note: Remove this patch when upgrading to a version with unconditional navigator unmount tracking. Keep the mount-time reset for StrictMode effect replay.

### [@react-navigation+native+7.4.1+001+initial.patch](@react-navigation+native+7.4.1+001+initial.patch)

- Reason: Allows us to use some more advanced navigation actions without messing up the browser history
- Upstream PR/issue: https://github.com/react-navigation/react-navigation/pull/12751 (`route.history` + `pushParams`, added upstream for this use case); originating issue https://github.com/react-navigation/react-navigation/issues/12460. On the v8 upgrade, evaluate adopting `pushParams` to shrink this patch.
- E/App issue: [#21356](https://github.com/Expensify/App/issues/21356)
- PR Introducing Patch: [#24165](https://github.com/Expensify/App/pull/24165)
- PR Updating Patch: [#32087](https://github.com/Expensify/App/pull/32087) [#42465](https://github.com/Expensify/App/pull/42465) [#64155](https://github.com/Expensify/App/pull/64155) [#103346](https://github.com/Expensify/App/pull/103346) [#101715](https://github.com/Expensify/App/issues/101715) [#103961](https://github.com/Expensify/App/issues/103961)
- Note: Re-ported onto 7.4.1. `createMemoryHistory` and `useLinking` were refactored upstream (`getPathWithoutHash`, `getHistoryLength`, `pendingPopStateDelta`, `isPoppingLastEntry`), so the hunks were re-anchored instead of applied verbatim: `backIndex` keeps upstream's hash handling and adds the focused-route-key match, and `useLinking` keeps upstream's `pendingPopStateDelta` guard and `getHistoryLength` delta while re-adding `historyDeltaByKeys`/`getStaleHistoryDiff`. Two parts of the old patch became redundant and were dropped: the `findFocusedRouteKey` helper file now matches upstream's own module, and the extra `history.replace` right after `history.go(nextIndex - currentIndex)` duplicated the replace that upstream already runs at the end of the same `try` block.
- Note: The `popstate` listener keeps upstream's `isPoppingLastEntry` → `GO_BACK` shortcut, which preserves live state changes (e.g. `SET_PARAMS` on a screen under a modal), but targets the `GO_BACK` at the navigator whose history changed (`currentFocused.key` from `findMatchingState`). An untargeted `GO_BACK` is handled by the deepest focused navigator (e.g. the reports split), even when the browser history change happened in the tab or root navigator, so the screen drifted from the URL ([#103961](https://github.com/Expensify/App/issues/103961)).
- Note: The `popstate` listener skips the `GO_BACK` shortcut when the last history entry of that navigator is a custom string entry (e.g. a `useSyncModalWithHistory` back-guard). No router can pop such an entry with `GO_BACK`, so it falls back to `resetRoot(record.state)` (the pre-7.3 behavior), which drops the entry and lets the modal close on browser Back.
- Note: The same fallback applies (`hasDifferentLeadingCustomEntries`) when the history starts with more or fewer custom string entries than the record (the reveal padding `CUSTOM_HISTORY-REVEAL_PADDING`), since the lengths then differ from the browser records and `GO_BACK` has nothing to pop. With the same padding on both sides, a real pop (e.g. closing a modal opened after a reveal) still uses `GO_BACK`.
- Note: When history gets shorter and `backIndex` finds no entry for the new focused route, the route never had an entry of its own: it was pushed in one go with the removed route (e.g. the Expense quick action opens the RHP with the confirmation and the participant step at once), so both share the current entry. `hasEntryForFocusedRoute` detects that and the current entry is replaced. Upstream's `go(historyDeltaByKeys)` fallback stepped back onto the entry below (e.g. Home) and overwrote it, so browser Back skipped that screen.
- Note: On the React Navigation v8 upgrade, remove `isPoppingCustomHistoryEntry` and `hasDifferentLeadingCustomEntries` and handle `GO_BACK` for our custom history entries in the root router. Context: https://github.com/react-navigation/react-navigation/issues/13333 and https://github.com/react-navigation/react-navigation/pull/13334.

### [@react-navigation+stack+7.11.2+001+edge-drag-gesture.patch](@react-navigation+stack+7.11.2+001+edge-drag-gesture.patch)

- Reason: Adds `edgeDragGestureMonitor` implementation
- Upstream PR/issue: N/A
- E/App issue: [#15849](https://github.com/Expensify/App/issues/15849)
- PR Introducing Patch: [#18402](https://github.com/Expensify/App/pull/18402)
- PR Updating Patch: [#22678](https://github.com/Expensify/App/pull/22678) [#22437](https://github.com/Expensify/App/pull/22437) [#64155](https://github.com/Expensify/App/pull/64155) [#101715](https://github.com/Expensify/App/issues/101715)
- Note: Re-ported onto 7.11.2. The added and removed lines are unchanged. Only the surrounding context moved, because 7.10.x wrapped the gesture animation in `animationIdRef`/`isAnimatingRef` guards. 7.11.2 did not touch `Card.js` or `CardStack.js`, so the patch body is identical to the 7.11.1 one. `resetExpectingTouchendWithDelay()` still runs after those guards, so a stale animation callback that returns early no longer resets the monitor.

### [@react-navigation+stack+7.11.2+002+dontDetachScreen.patch](@react-navigation+stack+7.11.2+002+dontDetachScreen.patch)
- Reason: Prevents the second screen in the stack from being detached too early.  
  Additionally, setting `zIndex: Platform.OS === 'web' ? 'auto' : undefined` helps avoid issues in Safari where the home screen might be hidden due to `overflow: hidden`.
- Upstream PR/issue: N/A
- E/App issue: [#22372](https://github.com/Expensify/App/issues/22372)
- PR Introducing Patch: [#22437](https://github.com/Expensify/App/pull/22437)
- PR Updating Patch: [#33280](https://github.com/Expensify/App/pull/33280) [#37421](https://github.com/Expensify/App/pull/37421) [#49539](https://github.com/Expensify/App/pull/49539) [#64155](https://github.com/Expensify/App/pull/64155) [#65119](https://github.com/Expensify/App/issues/65119) [#101715](https://github.com/Expensify/App/issues/101715)
- Note: Not fully covered by the public `detachPreviousScreen` option (this also forces `activityState`). v8 replaces `detachInactiveScreens`/`detachPreviousScreen`/`freezeOnBlur` with a single `inactiveBehavior` option — re-evaluate this patch then.
- Note: Re-ported onto 7.11.2. `STATE_TRANSITIONING_OR_BELOW_TOP` is now a module-level constant upstream, so the patch no longer declares it. 7.11.2 (https://github.com/react-navigation/react-navigation/pull/13255) removed the `overflow: active ? undefined : 'hidden'` line from `CardA11yWrapper`, so the `zIndex` hunk was re-anchored on the line above it. The added lines are unchanged. With that `overflow: hidden` gone from `CardA11yWrapper`, the Safari case the `zIndex` part was added for may no longer happen. That has not been verified, so the `zIndex` part stays.

### [@react-navigation+stack+7.11.2+005+rnw-022-no-interaction-manager.patch](@react-navigation+stack+7.11.2+005+rnw-022-no-interaction-manager.patch)

- Reason: react-native-web 0.22.0 removed `InteractionManager`, so the web build fails with an `ESModulesLinkingError` on the web-only `views/InteractionManager.js`, which reads it from `react-native`. The patch exports `undefined` there instead. `Card` only calls it with optional chaining, so on web it skips the interaction handle. The native `InteractionManager.native.js` is not touched. **This patch can be removed on the upgrade to React Navigation v8**, which no longer uses `InteractionManager`.
- Upstream PR/issue: not reported, because the v8 branch no longer uses `InteractionManager` and the fix only matters until the App moves to v8. Still present on the `7.x` branch as of 7.13.0.
- E/App issue: [#110666](https://github.com/Expensify/App/issues/110666)
- PR Introducing Patch: https://github.com/Expensify/App/pull/110944
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+002+active-indicator-color-precedence.patch](@react-navigation+bottom-tabs+7.19.2+002+active-indicator-color-precedence.patch)

- Reason: `tabBarActiveIndicatorColor` was never applied on the native Android tab bar: a missing pair of parentheses made `??` bind to the `typeof` check, so the indicator always got `tabBarActiveTintColor` at 10% alpha. The patch restores the intended precedence, so the active indicator pill takes the color from the design. **This patch can be removed on the upgrade to React Navigation v8**, whose rewritten native tab view no longer has the bug.
- Upstream PR/issue: not reported, because the v8 branch already fixes it and the fix only matters until the App moves to v8. Still present on the `7.x` branch as of 7.20.0.
- E/App issue: [#101169](https://github.com/Expensify/App/issues/101169)
- PR Introducing Patch: [#101339](https://github.com/Expensify/App/pull/101339)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+003+hidden-tab-items.patch](@react-navigation+bottom-tabs+7.19.2+003+hidden-tab-items.patch)

- Reason: Adds a `tabBarItemHidden` option to the native bottom tabs. The App registers six tabs but the native bar can show at most five (Material's `BottomNavigationView` throws past five, and `UITabBar` folds the rest into a "More" tab), and which five depends on the Insights beta: Insights with it, Account without it. A native tab bar cannot hide one of its items, so a route with `tabBarItemHidden` gets no `Tabs.Screen` at all. When such a route is focused, it is drawn in JS over the native host with the tab bar hidden, while the host keeps the last focused visible tab selected underneath. A hidden route stays mounted once visited. Nothing native changes. The host's selection is derived from the tab history, skipping routes that are hidden by then, so a beta change that hides the selected route cannot leave the host pointing at a removed tab. A route that moves between hidden and visible is remounted, and a hidden route ignores preloading and emits no transition events. Native reporting the tab that sits under a focused hidden route, as Android does when it rejects an unchanged request as repeated on a re-render, confirms the state instead of moving JS to that tab, so the hidden route stays open. The patch also forwards a `tabBarAccessibilityLabel` option to RNScreens' `tabBarItemAccessibilityLabel`. The iOS tab labels are drawn into the icon images, so without it VoiceOver announces the tabs with no name. **This part can be removed on the upgrade to React Navigation v8**, which forwards the same option. The `tabBarItemHidden` part has no upstream counterpart and stays.
- Upstream PR/issue: not reported, because hiding an item from a native tab bar has no native counterpart and this works around it in JS for the App's tab set; the accessibility label part is already in v8.
- E/App issue: [#101169](https://github.com/Expensify/App/issues/101169)
- PR Introducing Patch: [#101339](https://github.com/Expensify/App/pull/101339)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+004+stable-native-tab-identity.patch](@react-navigation+bottom-tabs+7.19.2+004+stable-native-tab-identity.patch)

- Reason: Identifies each native tab by its route name instead of its route key. The App gives the focused tab route a new key on purpose when it pre-inserts a screen under the RHP (`markFocusedTabRouteForRemount` in `GetStateForActionHandlers.ts`, #90985), so the split navigator remounts without a push-transition flash. Keyed by route key, that new key replaced the whole `Tabs.Screen`. Android never removes the old one: `TabsHostViewManager` does not override `getChildAt`/`getChildCount`, so Fabric's `removeViewAt` finds no child at that index ("view already removed from parent!") and skips `TabsHost.unmountReactSubviewAt`, while the insert goes through. The bar then shows the tab twice, and the stale copy opens a blank page. With this patch the native tab (`key`, `screenKey`, `navStateRequest.selectedScreenKey` and the selection events) uses the route name, which stays the same, and only the tab's content is keyed by the route key, so a re-keyed route still remounts its content inside the same native tab. **Remove this patch** once react-native-screens removes Android tabs correctly and React Navigation's native tab view no longer recreates a tab when its route key changes.
- Upstream PR/issue: not reported yet. The Android removal bug belongs to react-native-screens (`TabsHostViewManager`).
- E/App issue: [#104230](https://github.com/Expensify/App/issues/104230), [#104233](https://github.com/Expensify/App/issues/104233)
- PR Introducing Patch: [#104238](https://github.com/Expensify/App/pull/104238)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+005+hidden-tab-under-tab-bar.patch](@react-navigation+bottom-tabs+7.19.2+005+hidden-tab-under-tab-bar.patch)

- Reason: Keeps the native tab bar, with no item drawn as selected, while a `tabBarItemHidden` route (patch 003) is focused. This replaces two parts of patch 003: the hidden routes are drawn inside the first visible tab instead of over the host with the tab bar hidden, and the host selects that first visible tab instead of the last visible one in the tab history. The user tapping that tab leaves the hidden route, while native reporting it on its own still confirms the state as in patch 003. The RNScreens prop that hides the selection is added by its patch 007.
- Upstream PR/issue: not reported, because it builds on patch 003, which has no upstream counterpart.
- E/App issue: [#104197](https://github.com/Expensify/App/issues/104197)
- PR Introducing Patch: [#104491](https://github.com/Expensify/App/pull/104491)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+006+hidden-tab-host.patch](@react-navigation+bottom-tabs+7.19.2+006+hidden-tab-host.patch)

- Reason: Adds a `tabBarItemHostRouteName` option for `tabBarItemHidden` routes (patch 003). With the flat navigation beta the native bar shows Home, Inbox, Expenses, Reports and More, but Expenses and Reports both open the Search navigator and More stands for Insights and Workspaces, so those routes are hidden and drawn inside a placeholder tab that stands in for them. A hidden route whose host is a visible route is drawn inside that tab instead of the first visible tab (patch 005), and that tab shows as selected while the hidden route is focused, so the user tapping it is a repeated selection rather than leaving the hidden route. It also mounts ahead of its first visit, the way a visible tab does, deferred until after the first commit unless its `lazy` option is on. The route a host last showed stays laid out in it while another tab is focused, since native shows a tapped tab before JS focuses the route drawn in it, and a route hidden with `display: none` would show as an empty tab until then. When the host has its own selection disabled, as More does, native skips the pop to root and scroll to top on its repeated selection and leaves the tap to its `tabPress` listener. With this patch alone, moving a hidden route to another host moves its content to another native tab, which remounts its components; its navigation state is kept. Patch 008 keeps it mounted.
- Upstream PR/issue: not reported, because it builds on patch 003, which has no upstream counterpart.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR Introducing Patch: [#106500](https://github.com/Expensify/App/pull/106500)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+007+native-selection-from-current-state.patch](@react-navigation+bottom-tabs+7.19.2+007+native-selection-from-current-state.patch)

- Reason: The native tab selection handlers compared the tab native reported with the tab selected in the last render. When the JS thread is busy, native can report several taps before JS renders again, so a tap back to the tab of that render after a tap on another tab, such as Home, Inbox, Home, was taken for a repeated selection and only confirmed. JS stayed on Inbox and then selected it in the native bar again, so the bar jumped back to a tab the user had left. The handlers now read the focused route from the navigator's current state.
- Upstream PR/issue: not reported yet. The same comparison exists upstream in `onTabSelected` of `NativeBottomTabView`, without the hidden route parts of patches 003 to 006.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR Introducing Patch: [#106500](https://github.com/Expensify/App/pull/106500)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+008+hidden-tab-host-trades-places.patch](@react-navigation+bottom-tabs+7.19.2+008+hidden-tab-host-trades-places.patch)

- Reason: With patch 006, a hidden route that names another host is drawn inside another native tab. React cannot move a mounted subtree to another parent, so every switch between Expenses and Reports remounted the whole Search navigator and showed an empty screen while it was rebuilt. A hidden route now stays inside the first host it had.
  - On iOS the tab of the host it names shows the route's native view while it is selected (react-native-screens patch 014): the routes with an explicit host share one view with the `RNSTabsHostedContent` native ID, and each tab gets the key of the screen whose view it shows in `hostedContentSourceScreenKey`. Every item stays a tab of its own, so the tab bar animates its selection as before and a tap shows the route at once. The shared view holds every route drawn in that tab, so a tab gets the key only while the tab the route is drawn in shows that route on top. Otherwise, for example when Search is drawn in More and Workspaces is the route More shows, the selected tab would show Workspaces, so the press is taken in JS as on Android (see below). While that press is pending, the tab the route is drawn in draws it over the focused route, so the pressed tab shows the route at once while JS opens it. A route that was never visited has drawn nothing yet, so the pressed tab shows its own placeholder until JS opens the route. Tabs whose native selection is disabled or taken in JS get `interceptsPreventedSelectionTaps` (patch 013, an iOS prop) only in a bar with hosted routes.
  - On Android the two tabs trade their places in the bar (the `tabBarItemOrder` prop of react-native-screens patch 012) and each draws the item of the other, so the bar highlights the named host over content that never moved. Native reports a tab by its screen key, so the `tabPress` event and the navigation go to the route whose item the tab draws. A tab trades with one tab at a time and the focused route goes first. A new `tabBarItemHiddenRouteName` option names the hidden route a press on a visible tab's item opens. While that route is drawn in another tab, native does not select the pressed tab, which would show empty until JS answers. The bar shows the pressed item selected over the hidden route in a commit of its own, and the `tabPress` event is sent in the next task, because native mounts a commit only when the task that made it ends and the render of the navigation would hold the bar back. A press that starts no navigation puts the bar back, and one whose navigation never names the pressed item expires after 2 s.
  - While it is not focused, a hidden route is laid out only under an item that shows it rightly: the host it names has to be its own tab or a tab whose item opens it, and its tab has to hold the item of that host on Android or show no view of another tab on iOS. Native shows a tab as soon as its item is tapped, so the route is also laid out in its own tab while the item that tab holds opens it, whichever host it names: Search on a saved search, which names More, shows under Expenses at once when it is drawn there, and on Android also under Reports while the tab of Search holds the Reports item of a pending press. Under any other item the tab shows its own content, such as the Search skeleton of the Expenses and Reports placeholders, until JS answers the tap.
  - Without a hidden route that has a host, no order, no source key and no tap interception are sent and nothing changes.
- Upstream PR/issue: not reported, because it builds on patch 003, which has no upstream counterpart.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR Introducing Patch: [#107108](https://github.com/Expensify/App/pull/107108)
- PR Updating Patch: N/A

### [@react-navigation+bottom-tabs+7.19.2+009+selected-item-over-current-tab.patch](@react-navigation+bottom-tabs+7.19.2+009+selected-item-over-current-tab.patch)

- Reason: Adds a `tabBarSelectedItemRouteName` option to the native bottom tabs: the name of the visible tab whose item the bar shows as selected in place of the focused tab's, while the content of the focused tab stays on screen. The flat nav bar sets it to More while the More menu is open, so the iOS selection lens and the Android active indicator sit on More over the screen the user opened the menu from, and go back when the menu closes. The bar reads the option from the focused tab. It needs no new native code and reuses the two mechanisms of patch 008.
  - A focused hidden route that names a host is treated as if it named that tab as its host, so the bar highlights the item the way it does when the route moves to that host. The route stays in the tab it is drawn in, as the named tab is only the item shown and not a host the route moved to.
  - Any other focused route, which is a visible tab or a hidden route without a host drawn in the first tab, keeps its tab. On Android that tab trades places with the named tab and draws its item (`tabBarItemOrder`, react-native-screens patch 012). On iOS the named tab is selected and shows the native view of that tab (`hostedContentSourceScreenKey`, react-native-screens patch 014), so UIKit moves the selection as on any tab switch while the same content stays under it. For that, in a bar with hosted routes on iOS the whole content of every tab, its own screen and the hidden routes drawn in it, is now inside the one view with the `RNSTabsHostedContent` native ID, where patch 008 put only the hidden routes with a host. The bar shows its selection while the option is set even over a hidden route without a host, which otherwise hides it (patch 005).
  - A tab shown under the item of a tab with its own selection disabled leaves a repeated selection of that item to its `tabPress` listener, as patch 006 does for a host.
  - On Android the named tab draws the item of the tab left shown under it, and its own content is not the screen the user is on. Native selecting it at a tap on that item showed that content, an empty screen for More, until JS closed the menu and put the tabs back. The tap is prevented, so it only reaches the `tabPress` listener of the item and the tab under the menu stays selected.
  - On iOS the view of the tab shown under the item sits over the own content of the named tab, which another tab can still show at a tap, such as Expenses showing a Search drawn in More. The hidden routes of the named tab stay laid out under that view, so such a tap shows them at once. Only a tab showing the hosted routes of another tab stops laying out its own.
  - A pending item press of patch 008 goes before the option. Its `tabPress` is sent in a later task, so the render in between still has the option set by the menu the press is about to close. On Android the trade for the option would take the tab the hidden route of the press is drawn in, so that tab could not take the pressed item: it was selected under the item of the focused tab, with the hidden route not laid out. While a press is pending the option is ignored, so the bar shows the pressed item over the hidden route as it does without the menu.
  - A `tabBarItemSelectedOverCurrentTabOnPress` option lets native select such an item itself at the user's tap. The flat nav bar sets it on More for a signed-in user. A prevented tap makes the iOS bar move its selection to the item and back, and then `tabBarSelectedItemRouteName` moves it there again. react-native-screens patch 013 keeps the tap away from the bar with a view over the item, but the floating bar of iPadOS 18 and later has no item views to cover. With the option, on iOS a tab with `tabBarSelectionEnabled: false` is not prevented: ahead of the tap it names the tab the focused route is drawn in as the view it shows (`hostedContentSourceScreenKey`), so native selects it over the same content, and the user's selection sends `tabPress` without navigating to the tab. The listener then sets `tabBarSelectedItemRouteName`, and JS asks for the selection native already has, over the same view. After a press whose listener does not set it, JS asks for the tab of the focused route again. Native puts the lent view over the tab's own content, so the hidden routes of that tab stay laid out for another tab that shows them. On Android, where the tabs trade places, and during a pending item press the tap stays prevented as before.
  - Without the options nothing changes, and a bar without hosted routes keeps the view hierarchy it had.
- Upstream PR/issue: not reported, because it builds on patch 003, which has no upstream counterpart.
- E/App issue: [#105632](https://github.com/Expensify/App/issues/105632), [#107339](https://github.com/Expensify/App/issues/107339), [#110029](https://github.com/Expensify/App/issues/110029)
- PR Introducing Patch: [#107991](https://github.com/Expensify/App/pull/107991)
- PR Updating Patch: N/A

### Removed patches

- `@react-navigation+native+7.1.33+003+increase-history-go-popstate-fallback-timeout.patch` was dropped: upstream raised the `createMemoryHistory.go()` fallback timeout from 100ms to 1000ms in 7.3.18 (https://github.com/react-navigation/react-navigation/pull/13217), with the same Firefox rationale as our patch. Original context: [#94571](https://github.com/Expensify/App/issues/94571) / [#95980](https://github.com/Expensify/App/pull/95980), upstream issue https://github.com/react-navigation/react-navigation/issues/11145.

  One behaviour difference is worth a Firefox regression check on #94571: when the timeout does fire, upstream removes its own `popstate` listener and rejects the `go()` promise if the browser hasn't landed on the expected entry (`window.history.state?.id !== targetId`), whereas it used to resolve. That check came from 7.3.8 (https://github.com/react-navigation/react-navigation/commit/788d7c565554d85fc7d3c3b9d1a7829e1847b8da), not from the timeout change. Rejecting skips the trailing `history.replace`, which upstream documents as deliberate: the entry we are on may not be the one we intended to land on. Both variants still deliver a late `popstate` to external listeners, so this only changes what happens to the history record in the >1s case.

  `tests/unit/Navigation/createMemoryHistoryTest.ts` covered the old contract and now asserts the new one: a timed-out traversal rejects, and the in-time case points `window.history.state` at the target entry first, the way a real traversal does.

- `@react-navigation+stack+7.8.5+005+clip-inactive-card-inside-card.patch` was dropped: upstream shipped the same fix in `@react-navigation/stack` 7.11.2 (https://github.com/react-navigation/react-navigation/pull/13255, reported in https://github.com/react-navigation/react-navigation/issues/13254). The patch came from [#101093](https://github.com/callstack-internal/Expensify-App/pull/101093) to keep the shadow of the card under the focused one on the web floating RHP. Upstream drops `overflow` from `CardA11yWrapper` and clips inactive cards in `CardContent` through `pageOverflowEnabled: active && headerMode !== 'float' && presentation !== 'modal'`, so the stacked RHP shadow survives the same way. The clip sits one level below where our patch put it, so the built-in `styles.shadow` edge view inside `Card` is no longer clipped on inactive cards. The active card covers that edge.
