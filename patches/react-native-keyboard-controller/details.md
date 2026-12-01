# `react-native-keyboard-controller` patches

### [react-native-keyboard-controller+1.24.0+001+fix-insets-in-landscape.patch](react-native-keyboard-controller+1.24.0+001+fix-insets-in-landscape.patch)

- Reason:
  
    ```
    In EdgeToEdgeReactViewGroup.setupWindowInsets(), the library unconditionally applies navBarInsets.left and navBarInsets.right as margins on the content view, even though the bottom margin is already conditional on navigationBarTranslucent. In landscape mode on Android, the navigation bar moves to the side of the screen, and these unconditional margins shrink the content area by the nav bar width. This causes useSafeAreaFrame() to report a reduced windowWidth and useSafeAreaInsets() to return 0 for left/right insets, since the SafeAreaProvider view no longer overlaps with the nav bar area. The patch makes left/right margins respect the same shouldApplyZeroPaddingBottom condition used for the bottom margin.
    ```
  
- Upstream PR/issue: -
- E/App issue: https://github.com/Expensify/App/issues/87307
- PR introducing patch: https://github.com/Expensify/App/pull/87376

### [react-native-keyboard-controller+1.24.0+002+apply-initial-keyboard-state-on-ui-thread.patch](react-native-keyboard-controller+1.24.0+002+apply-initial-keyboard-state-on-ui-thread.patch)

- Reason:
  
    ```
    KeyboardAvoidingView sets its starting keyboard state from the JS thread when it mounts. Reanimated applies those writes on the UI thread later, once the JS thread is free. When a screen opens with a focused input, such as a chat with a draft, the keyboard can open before that happens. The late writes then reset the view to "keyboard closed, height 0", so it never adds the bottom padding and the composer stays behind the keyboard. The patch applies the starting state on the UI thread and skips it if a keyboard event arrived after the keyboard handlers were attached. The same sync runs again whenever the handlers are attached again. That happens when a frozen screen, such as a chat covered by another screen, becomes visible. The keyboard may have opened or closed while it was frozen, and without the sync the chat kept the old keyboard padding below the composer. The autofocus part is the change from the upstream PR below.
    ```
  
- Upstream PR/issue: https://github.com/kirillzyusko/react-native-keyboard-controller/pull/1685 (closed in favour of https://github.com/kirillzyusko/react-native-keyboard-controller/pull/1802, which is merged but not released yet). Check whether this patch can be removed when upgrading past 1.24.0.
- E/App issue: https://github.com/Expensify/App/pull/100733#issuecomment-6411009930, https://github.com/Expensify/App/issues/106859
- PR introducing patch: https://github.com/Expensify/App/pull/106003

### [react-native-keyboard-controller+1.24.0+003+rename-objc-uiutils-class.patch](react-native-keyboard-controller+1.24.0+003+rename-objc-uiutils-class.patch)

- Reason:
  
    ```
    Since 1.24.0 the library exposes its Swift `UIUtils` class to Objective-C as `UIUtils`. HybridApp already has an Objective-C class with that name (`Mobile-Expensify/iOS/Expensify/Libraries/YAPL-Cocoa/Misc/UIUtils.swift`), and pods are linked statically, so the iOS HybridApp build fails with "duplicate symbol '_OBJC_CLASS_$_UIUtils'". The patch renames the library's Objective-C class to `KCUIUtils` in the Swift source, in the checked-in Swift header that the Swift Package Manager build uses, and at its only Objective-C call site. The Swift name stays `UIUtils`.
    ```
  
- Upstream PR/issue: None. The name only collides with HybridApp's own `UIUtils` class, so there is nothing to fix upstream.
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: 🛑 TODO
