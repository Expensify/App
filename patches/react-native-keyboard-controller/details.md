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

### [react-native-keyboard-controller+1.24.0+003+reset-styles-when-behavior-changes.patch](react-native-keyboard-controller+1.24.0+003+reset-styles-when-behavior-changes.patch)

- Reason:
  
    ```
    KeyboardAvoidingView's "padding" behavior sets paddingBottom and "translate-with-padding" sets paddingTop and transform. Reanimated keeps the last value of a style that is no longer returned, so changing the behavior while the keyboard was open applied both. Expanding the composer to full size then left it one keyboard height too high. The patch makes each behavior reset the styles of the other one.
    ```
  
- Upstream PR/issue: Not filed yet, because the change is still being tested in the App. Remove this patch once an upstream fix is released.
- E/App issue: https://github.com/Expensify/App/issues/111215
- PR introducing patch: https://github.com/Expensify/App/pull/111105

### [react-native-keyboard-controller+1.24.0+004+skip-unchanged-styles.patch](react-native-keyboard-controller+1.24.0+004+skip-unchanged-styles.patch)

- Reason:
  
    ```
    KeyboardAvoidingView's style depends on the keyboard's progress, so it was committed on every frame while the keyboard moved. On iOS, "translate-with-padding" changes only when the keyboard starts and stops, so those commits repeated the same values and took about 20% of the main thread's time while the keyboard moved. The patch reads the progress only for the behaviors that follow it.
    ```
  
- Upstream PR/issue: Not filed yet, because the change is still being tested in the App. Remove this patch once an upstream fix is released.
- E/App issue: https://github.com/Expensify/App/issues/111215
- PR introducing patch: https://github.com/Expensify/App/pull/111105
