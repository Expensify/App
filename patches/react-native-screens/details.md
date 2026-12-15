# `react-native-screens` patches

### [react-native-screens+4.28.0+002+fix-push-same-view-controller-twice.patch](react-native-screens+4.28.0+002+fix-push-same-view-controller-twice.patch)

- Reason:

    ```
    Fixes an iOS crash: NSInvalidArgumentException "<RNSNavigationController> is pushing the same view
    controller instance (<RNSScreen>) more than once which is not supported".

    On iOS 16 and 17 (reproduced on the iOS 17.2 simulator, Sentry events are on iOS 16 and 17 only)
    UIKit can defer an animated push until the current Core Animation transaction commits. This happens
    when RNSScreenStackView applies a multi-screen change as setViewControllers:animated:NO followed by
    pushViewController:animated:YES in the same turn. Until UIKit runs the deferred push, the pushed
    RNSScreen is not in viewControllers and transitionCoordinator is nil, so neither of the existing
    guards in setPushViewControllers sees it. A second stack update in that window pushes the same
    RNSScreen again. When UIKit runs the deferred pushes, the second one fails its sanity check and throws
    from -[_UIAfterCACommitBlock run].

    The patch records the pushed controller when UIKit did not apply the push immediately (iOS < 18 only,
    newer versions keep the default path). While that push is pending, setPushViewControllers skips
    updates and remembers that it skipped one. The wait ends, and a skipped update runs once on the next
    main queue turn, when one of these happens:
    - navigationController:willShowViewController:animated: or didShowViewController:animated: reports
      the pending controller (didShow for any other controller does not count: the non-animated
      setViewControllers: right before the push reports didShow for its own top controller, sometimes
      before UIKit runs the held push),
    - a later update finds the pending controller in viewControllers.
    The skip runs before the "no change" early return in setPushViewControllers: while the push is held,
    viewControllers still equals the stack from before the push, so an update that removes the pushed
    screen would otherwise return early and never be replayed.
    The pending controller is a weak reference. UIKit retains it until the held push runs (the push then
    reports willShow and ends the wait), so in practice it is only freed if UIKit drops the push. The next
    stack update then clears the pending state together with the skipped-update flag and applies the
    full stack.
    prepareForRecycle resets the state, since a recycled stack gets a full update on the next attach. If
    a push is still held at that point, the recycled view gets a new navigation controller: resetting the
    old one may not cancel the held push, which could otherwise land in the recycled stack. The old
    navigation controller (detached, no delegate) receives the held push and is then released.
    Detaching from the window keeps the state: Fabric can detach and reattach a stack before UIKit runs
    the held push, and the update on reattach would otherwise push the same controller again. The held
    push still runs while the stack is detached, so the update on reattach finds the controller in
    viewControllers and ends the wait. There is no timer and no retry loop: like the rest of
    react-native-screens, the patch waits for UIKit callbacks instead.

    This follows the approach the react-native-screens maintainers described as correct (keep pending
    operations until they show up in the navigation controller), narrowed to this one case. RNS 5 changes
    this model.
    ```

- Upstream PR/issue: 🛑 No upstream PR. Discussed with the react-native-screens maintainers: RNS 4.x is in maintenance mode and the general fix (keep pending operations until they show up in the navigation controller) is RNS 5 material. Remove this patch when upgrading to RNS 5. Standalone repro: https://github.com/WojtekBoman/rns-ios17-push-same-vc-twice-repro
- E/App issue: https://github.com/Expensify/App/issues/102743
- PR introducing patch: https://github.com/Expensify/App/pull/103603

### [react-native-screens+4.28.0+001+fix-fragment-already-added-in-screenstack-onupdate.patch](react-native-screens+4.28.0+001+fix-fragment-already-added-in-screenstack-onupdate.patch)

- Reason:

    ```
    This patch fixes a fatal Android crash (java.lang.IllegalStateException: Fragment already added: ScreenStackFragment) in ScreenStack.onUpdate.

    When re-attaching screens from visibleBottom upward, onUpdate adds every fragment without checking whether it is already attached. If the screen under a translucent modal (for example, the AI features promo modal) is detached while the modal stays attached, the modal is added twice in the same transaction and the commit throws. The patch removes an already attached fragment before re-adding it, so it is re-appended in stack order and the translucent top stays on top.

    The skip-only guard proposed upstream stops the crash but leaves the modal hidden behind the re-added screen. Remove this patch once upstream ships a fix that keeps the draw order.
    ```

- Upstream PR/issue: https://github.com/software-mansion/react-native-screens/issues/4156, https://github.com/software-mansion/react-native-screens/pull/4157
- E/App issue: https://github.com/Expensify/App/issues/102046
- PR introducing patch: https://github.com/Expensify/App/pull/103126

### [react-native-screens+4.28.0+002+animate-hiding-the-native-tab-bar.patch](react-native-screens+4.28.0+002+animate-hiding-the-native-tab-bar.patch)

- Reason: The App hides the native tab bar on screens that are not a tab root, which React Navigation forwards to RNScreens as `tabBarHidden` (it derives the flag from `tabBarStyle.display === 'none'`). RNScreens calls UIKit's `setTabBarHidden:animated:` with `animated:NO`, so the bar blinks in and out instead of travelling with the screen that hid it. The patch animates the change once the bar is in a window, which lets UIKit run its own show/hide animation without animating the bar out on the first render. The pre-iOS 18 branch is left alone: it assigns `tabBar.hidden` directly and has no animated counterpart. **This patch can be removed on the bump to react-native-screens 4.29.0**, the first release with the upstream fix linked below.
- Upstream PR/issue: fixed upstream by [software-mansion/react-native-screens#4632](https://github.com/software-mansion/react-native-screens/pull/4632), which animates by default behind a new `ios.tabBarHiddenAnimationEnabled` prop, and [#4673](https://github.com/software-mansion/react-native-screens/pull/4673), which skips the animation on the first render. Both are merged after the 4.28.0 release and labeled for the v4 backport.
- E/App issue: [#101169](https://github.com/Expensify/App/issues/101169)
- PR introducing patch: [#101339](https://github.com/Expensify/App/pull/101339)

### [react-native-screens+4.28.0+003+android-tab-label-typography.patch](react-native-screens+4.28.0+003+android-tab-label-typography.patch)

- Reason: Three changes to the Android tab labels, all in `TabsAppearanceApplicator`, which React Navigation has no option for.
  - Bold selected label. The Android tab bar takes one font weight for every label, while the design marks the selected tab with a bold label, the same way the JS side bar does. Material's `BottomNavigationView` draws each item with two labels, a small one shown while unselected and a large one shown while selected. `updateFontStyles` sets the large label's typeface with `Typeface.BOLD`, the way Material applies its own bold, so Android picks the bold face of the same font family. Material's `setItemTextAppearanceActiveBoldEnabled` is not used for this: it re-applies Material's 12sp text size to the large label alone and recomputes the selected item's offset from the difference between the two labels' sizes, so every selected tab would sit higher than the others.
  - Letter spacing. `updateFontStyles` replaces the typeface and size of Material's tab labels but keeps the rest of Material 3's `LabelMedium` text appearance, which tracks letters 0.5sp apart. With Expensify Neue the labels read too spread out next to the rest of the app, so the patch sets the letter spacing of both labels to 0.
  - Font size unit. The App passes font sizes already scaled by the system font scale (`getValueUsingPixelRatio`), and RNScreens read them as sp, scaling them twice. The patch reads them as dp.
- Upstream PR/issue: not reported. The bold label and letter spacing are App typography; the font size unit needs the `allowFontScaling`-like option RNScreens suggests but lacks ([#104205](https://github.com/Expensify/App/issues/104205)).
- E/App issue: [#101169](https://github.com/Expensify/App/issues/101169), [#104224](https://github.com/Expensify/App/issues/104224)
- PR introducing patch: [#101339](https://github.com/Expensify/App/pull/101339)

### [react-native-screens+4.28.0+004+no-android-tab-icon-tint.patch](react-native-screens+4.28.0+004+no-android-tab-icon-tint.patch)

- Reason: The Android account tab shows the user's avatar. `TabsAppearanceApplicator` assigns `bottomNavigationView.itemIconTintList` unconditionally, and a `ColorStateList` tint is `SRC_IN`, so it flattens the avatar to a solid silhouette in the tint color. React Navigation's `tinted: false` only reaches iOS, since `getPlatformIcon` in `@react-navigation/bottom-tabs` always hands Android a plain `imageSource`. The patch drops the icon tint list so Android draws every icon bitmap as supplied. The App recolors the glyphs off-screen in Skia for both selection states, so they keep the design's colors. Label colors are untouched and keep coming from `tabBarItemTitleFontColor`.
- Upstream PR/issue: not reported, because dropping the tint for every icon fits only a bar whose icons all arrive pre-colored, as the App's do. The disabled and focused icon colors go with it, which the App does not use.
- E/App issue: [#101169](https://github.com/Expensify/App/issues/101169)
- PR introducing patch: [#101339](https://github.com/Expensify/App/pull/101339)

### [react-native-screens+4.28.0+005+hidden-android-tab-bar-touches.patch](react-native-screens+4.28.0+005+hidden-android-tab-bar-touches.patch)

- Reason: On Android, a hidden native tab bar is set to `View.GONE`. `TabsContainer` is a `FrameLayout`, which skips `GONE` children during layout, so the bar keeps the bounds it had while visible. React Native's `TouchTargetHelper` walks native children without checking visibility, so a touch inside those stale bounds targets the hidden bar instead of the React views drawn there. On a chat, that swallowed taps on the composer's emoji and + buttons while the keyboard was closed. The touch target search skips a child whose transform is non-invertible, so the patch scales the hidden bar to zero on the Y axis and back to one when it is shown. Its layout is left alone, so the bar's height and the insets derived from it do not change.
- Upstream PR/issue: TBD
- E/App issue: [#104226](https://github.com/Expensify/App/issues/104226)
- PR introducing patch: [#104238](https://github.com/Expensify/App/pull/104238)

### [react-native-screens+4.28.0+006+stack-scroll-to-top-uses-scroll-view-marker.patch](react-native-screens+4.28.0+006+stack-scroll-to-top-uses-scroll-view-marker.patch)

- Reason: On iOS, a second tap on a native tab scrolls the tab's content to the top. When the tab's root is a native stack, as with the Inbox tab's split navigator, `RNSScreenStack` handles that tap and picks the scroll view by following each view's first native subview. On the Inbox the first one it reaches is the horizontal tab selector above the list. That selector is already at the top, so nothing scrolls. A `ScrollViewMarker` around the list registers the list's scroll view with the tabs screen, but the stack never reads it. The patch makes the stack scroll the marked scroll view while it shows a single screen, and fall back to the first-subview search otherwise, since the marker can sit on any screen of the stack. The marker only exists on iOS when `RNS_GAMMA_ENABLED=1` is set at `pod install`, which both Podfiles do.
- Upstream PR/issue: [#4985](https://github.com/software-mansion/react-native-screens/pull/4985)
- E/App issue: https://github.com/Expensify/App/issues/104284
- PR introducing patch: [#104368](https://github.com/Expensify/App/pull/104368)

### [react-native-screens+4.28.0+007+tab-bar-item-selection-hidden.patch](react-native-screens+4.28.0+007+tab-bar-item-selection-hidden.patch)

- Reason: Adds an iOS `tabBarItemSelectionHidden` prop to `Tabs.Host` that hides the iOS 26 liquid glass selection, which UIKit offers no API for. On Android the selected tab shows neither a bold label nor its selected icon while the active indicator is transparent. Used for Account, which has no bar item with the Insights beta (React Navigation patch 005). Leaving that state for another tab does not show the selection on the hidden tab first: on iOS the selection is shown again only after the tab switch, which runs without animation, and on Android the hidden tab keeps a transparent active indicator until it is selected again, so it does not fade out in the color of the new tab, which the shared indicator color takes on. On a foldable iPhone UIKit draws the tab bar items in a floating bar beside the tab bar and moves the selection views into it, so the patch searches the whole tab bar controller view, skipping the selected tab's content view, rather than the tab bar alone. The floating bar iPadOS draws at the top gives each item its own `_UITabSelectionView`, whose `hidden` and `alpha` UIKit animates on every selection change, so the patch covers that view with an empty `maskView` instead.
- Upstream PR/issue: not reported, because the iOS part hides private UIKit views by class name, which RNScreens would not take as is.
- E/App issue: [#104197](https://github.com/Expensify/App/issues/104197), [#105025](https://github.com/Expensify/App/issues/105025)
- PR introducing patch: [#104491](https://github.com/Expensify/App/pull/104491)
- PR updating patch: [#105139](https://github.com/Expensify/App/pull/105139), [#108905](https://github.com/Expensify/App/pull/108905)

### [react-native-screens+4.28.0+008+fix-android-tab-screen-removals.patch](react-native-screens+4.28.0+008+fix-android-tab-screen-removals.patch)

- Reason: On Android, a native tab that React removes is never removed natively. `TabsHost` keeps its tab screens in a list of its own and draws them through fragments inside its container, so the container is its only real child view. Fabric checks every removal through the view manager's `getChildAt`, and `TabsHostViewManager` did not override `getChildCount`/`getChildAt`, so Fabric never found the tab, logged "view already removed from parent!" and skipped the removal. The removed tab stayed in the bar next to the tab that replaced it, and once seven were registered the next rebuild of the bar crashed with `Maximum number of items supported by CustomBottomNavigationView is 6`. The patch answers `getChildCount`/`getChildAt` from that list, the same way `ScreenStackViewManager` does for its fragment-based children, so removals reach `TabsHost` again. The tab container still shows no content for a tab added after it selected its first tab, and still crashes when the selected tab is removed in place (upstream [#4904](https://github.com/software-mansion/react-native-screens/pull/4904) covers part of that), so `NativeTabLayout` keeps remounting the tab host when the set of tabs without a bar item changes.
- Upstream PR/issue: [software-mansion/react-native-screens#5074](https://github.com/software-mansion/react-native-screens/pull/5074), the same change as [#4812](https://github.com/software-mansion/react-native-screens/pull/4812) rebased onto the current tabs layout. Once it ships in a release we consume, this patch can be dropped.
- E/App issue: [#104505](https://github.com/Expensify/App/issues/104505)
- PR introducing patch: [#105020](https://github.com/Expensify/App/pull/105020)

### [react-native-screens+4.28.0+009+skip-android-tab-appearance-without-selected-tab.patch](react-native-screens+4.28.0+009+skip-android-tab-appearance-without-selected-tab.patch)

- Reason: On Android, unmounting a tab host crashed with `[RNScreens] No selected tab present`. React removes the host's tab screens one by one (patch 008), and the host still gets Fabric's mount callback, where it updates the bar appearance from its selected tab, which is gone by then. So the app crashed on any tab host unmount (the flat nav beta toggle, the `NativeTabLayout` key remount). The patch skips the appearance update while the selected tab is missing and keeps it pending until a tab is selected.
- Upstream PR/issue: not reported yet. The crash comes from the removals that [software-mansion/react-native-screens#5074](https://github.com/software-mansion/react-native-screens/pull/5074), the upstream PR of patch 008, lets reach the host, and that PR does not include this fix, so it belongs there.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR introducing patch: [#106500](https://github.com/Expensify/App/pull/106500)

### [react-native-screens+4.28.0+010+no-off-screen-tab-selection-animation.patch](react-native-screens+4.28.0+010+no-off-screen-tab-selection-animation.patch)

- Reason: On iOS, the first mount selects the restored tab through `setSelectedViewController:` before the tab bar is in a window, and UIKit animates that selection change. The animation is set up for the layout the bar has outside the window, which is a bottom bar. On a foldable iPhone the bar moves into the vertical bar column once it is in the window, so the still running animation morphs the liquid glass selection from the bottom bar's less rounded shape into the column's capsule, which shows as a squarer bubble on the selected tab right after launch. The patch selects the tab without animation while the controller's view has no window, the same way UIKit's own `setSelectedIndex:` in `setViewControllers:animated:` already does.
- Upstream PR/issue: not reported yet.
- E/App issue: [#107266](https://github.com/Expensify/App/issues/107266)
- PR introducing patch: [#107282](https://github.com/Expensify/App/pull/107282)

### [react-native-screens+4.28.0+011+custom-header-views-in-vertical-bar.patch](react-native-screens+4.28.0+011+custom-header-views-in-vertical-bar.patch)

- Reason: On a foldable iPhone (iOS 27.1 and later) UIKit moves the items of a navigation bar into the vertical bar, the column beside the content that also holds the status items and the tab bar. With the default `UIBarButtonItemAxisBehaviorAutomatic` it does that only for the items it draws itself, and keeps an item that wraps a custom view in the top bar. A header item of type `custom` is such an item (`ScreenStackHeaderLeftView` / `ScreenStackHeaderRightView`), and the create, scan and back buttons are header items of that type so that they look and behave in the vertical bar as the floating create and scan buttons do over the content. The patch sets `axisBehavior` to `UIBarButtonItemAxisBehaviorVerticalPreferred` on the bar button item of a header subview, so UIKit places it in the vertical bar when there is one. Without a vertical bar the item stays in the top bar as before. The app shows no other header subviews in a native navigation bar.

  The patch also puts a custom view back when UIKit drops it from the vertical bar. UIKit hosts the items of the vertical bar in views that it builds again when the traits of the navigation bar change, as on a rotation or a fold. On some of those changes, such as a folded phone turning from portrait to landscape with the bar on the trailing edge, it moves the custom view into a new host and frees that host on the next frame, which removes the view from the window. The item stays on the navigation item, and UIKit does not host its view again when it is given the same item. This is a UIKit bug that needs no React Native code to reproduce: it happens when the navigation controller is a child view controller whose view gets its frame during the layout of its parent, and not when that view resizes itself with an autoresizing mask. RNScreens sizes its navigation controller that way in `-[RNSScreenStackView layoutSubviews]`, and React Native sizes every view above it during layout too, so the patch repairs the result instead. So the view that wraps a header subview tells the subview when it has lost its superview. If the view still has none on the next turn of the main queue, while its item is on the navigation item of the screen that the bar shows, the subview makes a new bar button item and the header is applied again.
- Upstream PR/issue: [software-mansion/react-native-screens#5377](https://github.com/software-mansion/react-native-screens/issues/5377) asks for a way to move custom header views into the vertical bar. [software-mansion/react-native-screens#5142](https://github.com/software-mansion/react-native-screens/pull/5142) added an `axisBehavior` option for button and menu items only.
- E/App issue: https://github.com/Expensify/App/issues/107743
- PR introducing patch: https://github.com/Expensify/App/pull/107741

### [react-native-screens+4.28.0+012+tab-bar-item-order.patch](react-native-screens+4.28.0+012+tab-bar-item-order.patch)

- Reason: Android only. Adds a `tabBarItemOrder` prop to the tabs host: the screen keys in the order their items take in the tab bar. With the flat navigation beta, Expenses and Reports are two items over the one Search screen, and native shows the content of a tab only under its own item, so the tab that holds Search has to take the place of the item to highlight. Moving the tab in React replaces its fragment, which remounts Search. With this prop the React children keep their order, so no view is moved or recreated: the menu items are added in that order and, only when an order is given, the selected one is checked again after the menu is rebuilt. `TabsHostA11yCoordinator` paired tabs with menu items by index, so it now matches them by menu item id. A rebuilt menu has new item views: Material fades them in, React Native lays them out only on a later frame and Material sizes their active indicators later still, so once the update is done the patch ends that fade, lays the bar out and sizes the indicators itself. The rebuilt menu also selects its first item, so the place that was selected is selected again without an animation before the selected tab, and the indicator moves from there as it does on a tab switch. A tab that takes another place takes that item's icon in the same update, and a decode lands a few frames later, so the bitmaps of tab icons loaded before are kept and set right away. An empty or missing order keeps the order of the children, which is what every host gets without the beta. iOS does not use the order, see patch 014.
- Upstream PR/issue: not reported yet.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR introducing patch: [#107108](https://github.com/Expensify/App/pull/107108)

### [react-native-screens+4.28.0+013+ios-prevented-tab-selection-touches.patch](react-native-screens+4.28.0+013+ios-prevented-tab-selection-touches.patch)

- Reason: iOS only. The iOS 26 tab bar starts moving its liquid glass selection lens to an item on touch down, before it asks the delegate whether the tab can be selected. A tap on a tab with `preventNativeSelection`, such as the More item of the flat nav bar, pulled the lens to the item and let it spring back. A transparent view over each such item, placed in the tab bar controller's view rather than in the tab bar, takes the tap before the tab bar sees it and reports it the same way the prevented selection does. The views are kept between updates and only moved, since replacing one between touch down and touch up drops the tap. The views are made only for a screen with the new `interceptsPreventedSelectionTaps` prop, which the flat nav bar sets, so every other tab bar handles such taps as before. The selected tab keeps its taps, VoiceOver still activates the item through the tab bar, no view is made while the bar is hidden, and a tab bar without the private `_UITabButton` item views under it, such as the floating bar of a foldable iPhone, gets no such views. The item views are found by that class name, so if a later iOS renames the class, or their count stops matching the tabs, no view is made and the tab bar handles the taps itself as it did before this patch: only the lens moving to the item and back returns.
- Upstream PR/issue: not reported yet.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR introducing patch: [#107108](https://github.com/Expensify/App/pull/107108)

### [react-native-screens+4.28.0+014+ios-tab-hosted-content.patch](react-native-screens+4.28.0+014+ios-tab-hosted-content.patch)

- Reason: iOS only. With the flat navigation beta, Expenses and Reports are two tab bar items over the one Search screen. React cannot move a mounted subtree to another parent, so drawing Search inside the tab of its section remounts it on every switch. Trading the places of the two tabs (patch 012) does not fit iOS: the same tab stays selected, so the iOS 26 selection lens jumps instead of gliding and the bar draws one frame with the items in the wrong order. A tab screen can now show the hosted content of another screen while it is selected: the `hostedContentSourceScreenKey` prop names that screen, and the child view with the `RNSTabsHostedContent` native ID is its hosted content. The view stays a React child of its own screen and only its native parent changes, in `shouldSelectViewController` and before a selection from JS, so the content is there when UIKit shows the tab and the bar animates its selection as for any other tab. The view controllers inside the view (a nested stack) move to the view controller of the other screen with it, because UIKit requires the parent of a view controller to match the place of its view. A snapshot of the content stays in the screen it leaves for 0.6 s, which covers UIKit's cross-fade, so that screen does not fade out empty; it is removed before the view goes back to that screen. Before React adds or removes a child of a screen whose content is shown elsewhere, the view goes back to it, and is placed again after the transaction; the transaction is looked at only while a view is shown elsewhere. Without the prop nothing is looked up or moved.
- Upstream PR/issue: not reported yet.
- E/App issue: [#105631](https://github.com/Expensify/App/issues/105631)
- PR introducing patch: [#107108](https://github.com/Expensify/App/pull/107108)

### [react-native-screens+4.28.0+015+android-tab-icon-view-fits-wide-icons.patch](react-native-screens+4.28.0+015+android-tab-icon-view-fits-wide-icons.patch)

- Reason: On Android, Material sizes every tab icon view as a square of the bar's icon size and scales the icon down to fit it, so an icon wider than tall is squeezed. The flat nav More item draws the picked More menu entry with a smaller chevron at the right edge of the selected pill, which needs an icon as wide as the pill. The patch gives a tab whose icon is wider than tall an icon view of the icon's aspect ratio at the bar's icon height, and every other tab keeps its square view. The selected pill is still drawn behind the icon view, so the icon has to stay within the pill's width, as the App's does.
- Upstream PR/issue: not reported yet.
- E/App issue: [#105632](https://github.com/Expensify/App/issues/105632)
- PR introducing patch: [#107724](https://github.com/Expensify/App/pull/107724)

### [react-native-screens+4.28.0+016+fallback-to-react-native-status-bar.patch](react-native-screens+4.28.0+016+fallback-to-react-native-status-bar.patch)

- Reason: iOS asks the active native screen for the status bar style. When the screen does not set a style, or clears its option, use React Native's `StatusBar` style so the icons stay readable against the app's background.
- Upstream PR/issue: https://github.com/software-mansion/react-native-screens/issues/5137#issuecomment-6715750171
- E/App issue: https://github.com/Expensify/App/issues/101427
- PR introducing patch: https://github.com/Expensify/App/pull/108858

### [react-native-screens+4.28.0+017+header-subviews-loop-survives-sync-mount.patch](react-native-screens+4.28.0+017+header-subviews-loop-survives-sync-mount.patch)

- Reason: Fixes an iOS crash, NSGenericException "Collection was mutated while being enumerated", in `-[RNSScreenStackHeaderConfig updateHeaderStateInShadowTreeInContextOfNavigationBar:]`. On every layout of the navigation controller, the header config goes over its React subviews and has each one update its shadow state. With synchronous shadow state updates on, a subview whose frame changed commits and mounts right away, and that mount includes any React commit that is still waiting, which can add or remove header subviews from the array being enumerated. On a folded iPhone Duo the App takes the scan button out of the vertical bar items while a keyboard is open, and when that removal is still waiting as UIKit moves the bar items for the keyboard, it mounts mid-loop and crashes. The patch goes over a copy of the subviews. A subview that is unmounted during the loop still sends its update, for a node that is no longer in the shadow tree, and React drops it. The same change is upstream in 4.31.0, so the patch can go when the App moves to that version.
- Upstream PR/issue: https://github.com/software-mansion/react-native-screens/pull/4851 (fixes https://github.com/software-mansion/react-native-screens/issues/4811)
- E/App issue: https://github.com/Expensify/App/issues/109383
- PR introducing patch: https://github.com/Expensify/App/pull/109402

### [react-native-screens+4.28.0+018+ios-floating-tab-bar-prevented-selection-touches.patch](react-native-screens+4.28.0+018+ios-floating-tab-bar-prevented-selection-touches.patch)

- Reason: iOS only, extends patch 013 to the floating tab bar. On iPadOS 18 and later the tab bar controller draws a floating bar in place of its `tabBar`, which is then outside the window, so patch 013 found no `_UITabButton` item views and made no views over the items with `preventNativeSelection`. A tap on the More item of the flat nav bar pulled the selection lens to it and let it spring back to the selected tab. When `tabBar` is outside the window, the items are now read from the cells of the floating bar's private collection view, whose class name starts with `_UIFloatingTabBar`, in the order of their index paths, which is the order of the tabs. The view over each item is placed and kept the same way as in patch 013. If the collection view is not found, any of its views is hidden, a cell is not loaded, or the cells do not match the tabs one to one, no view is made and the bar handles the taps itself as before.
- Upstream PR/issue: not reported yet.
- E/App issue: [#110029](https://github.com/Expensify/App/issues/110029)
- PR introducing patch: [#110072](https://github.com/Expensify/App/pull/110072)
