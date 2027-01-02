# `react-native-web` patches

### [react-native-web+0.22.0+001+mvcp-onstartreached-lastspacer.patch](react-native-web+0.22.0+001+mvcp-onstartreached-lastspacer.patch)

- Reason:
  
    ```
    Applies several fixes to VirtualizedList, which inverted lists in E/App rely on:
    - maintainVisibleContentPosition and other fixes for inverted lists
    - only applies tail spacer constraints when the spacer is actually at the end of the list
    - stops `onStartReached` from re-triggering on every list content size change
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/24482, https://github.com/Expensify/App/pull/32843
- PR updating patch: https://github.com/Expensify/App/pull/110944 (ported to 0.22.0, VirtualizedList was rewritten upstream)

### [react-native-web+0.22.0+002+fix-pointer-event-down.patch](react-native-web+0.22.0+002+fix-pointer-event-down.patch)

- Reason:
  
    ```
    Treats a right-click mousedown (`buttons === 2`) as a primary pointer down, which fixes a JS console error when right-clicking in the App.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/38494
- PR updating patch: https://github.com/Expensify/App/pull/110944 (ported to 0.22.0)

### [react-native-web+0.22.0+003+switch-role.patch](react-native-web+0.22.0+003+switch-role.patch)

- Reason:
  
    ```
    Renders `role="switch"` as a `button` element, so switches are focusable and toggle with Enter and Space like a native button instead of a plain `div`.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/32843
- PR updating patch: https://github.com/Expensify/App/pull/110944 (ported to 0.22.0)

### [react-native-web+0.22.0+004+modal.patch](react-native-web+0.22.0+004+modal.patch)

- Reason:
  
    ```
    Removes the library's focus trap implementation and allows customizing zIndex of the modal. App can handle focus trapping and zIndex management on its own, allowing it to have custom implementation and fixes.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/39520 and https://github.com/Expensify/App/pull/76277
- PR updating patch: https://github.com/Expensify/App/pull/110944 (ported to 0.22.0)

### [react-native-web+0.22.0+005+fullstory-support.patch](react-native-web+0.22.0+005+fullstory-support.patch)

- Reason:
  
    ```
    Adds support for Fullstory props to `Text`, `TextInput`, `TouchableWithoutFeedback` and `View` components, eliminating the need to use hacky workarounds to apply Fullstory masking/metadata properties to them.
    ```
  
- Upstream PR/issue: The patch isn't something we can apply to upstream because we are specifically allowing custom props used by Fullstory to be forwarded to their respective DOM elements.
- E/App issue: As explained above the current solution can't be applied to upstream because it's tailored to Fullstory needs.
- PR introducing patch: https://github.com/Expensify/App/pull/67552
- PR updating patch: https://github.com/Expensify/App/pull/110944 (ported to 0.22.0)

### [react-native-web+0.22.0+006+text-default-style.patch](react-native-web+0.22.0+006+text-default-style.patch)

- Reason:
  
    ```
    0.22.0 gives Text a default `flexShrink: 0, minWidth: 0, minHeight: 0`, while 0.21 left the browser defaults. With it, Text in a flex row no longer shrinks and wraps, so text overflows its row (e.g. the section subtitles on Profile, Wallet and About). The patch removes these three defaults, so Text lays out like it did on 0.21. Text is rendered in too many places to fix each call site.
    ```
  
- Upstream PR/issue: N/A, 0.22.0 sets these defaults on purpose to match React Native's `Text` layout, so this keeps the 0.21 web layout for the App and isn't an upstream bug
- E/App issue: https://github.com/Expensify/App/issues/110666
- PR introducing patch: https://github.com/Expensify/App/pull/110944

### [react-native-web+0.22.0+007+fix-constrain-to-item-count.patch](react-native-web+0.22.0+007+fix-constrain-to-item-count.patch)

- Reason:
  
    ```
    `VirtualizedList._constrainToItemCount` passes the `clamp` arguments in the wrong order, so `first` can come out negative after maintainVisibleContentPosition shifts the window. The patch uses `clamp(0, cells.first, maxFirst)` like React Native's own VirtualizedList.
    ```
  
- Upstream PR/issue: 🛑, react-native-web vendors React Native's VirtualizedList, and React Native already has this fix, so it should come with the next vendor sync
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/24482
- PR updating patch: https://github.com/Expensify/App/pull/110944 (split out of the 0.21.4 initial patch)

### [react-native-web+0.22.0+008+shift-enter-newline.patch](react-native-web+0.22.0+008+shift-enter-newline.patch)

- Reason:
  
    ```
    0.22.0 handles Shift+Enter in `TextInput` like a plain Enter. Multiline form inputs on desktop web use `submitBehavior="blurAndSubmit"`, so Shift+Enter submitted the form instead of adding a new line. The patch restores the `!e.shiftKey` check from 0.21.4.
    ```
  
- Upstream PR/issue: 🛑, Shift+Enter as a new line is a desktop web convention the App relies on and React Native's `TextInput` doesn't have, so it's unlikely to be accepted upstream
- E/App issue: https://github.com/Expensify/App/issues/110666
- PR introducing patch: https://github.com/Expensify/App/pull/110944

### [react-native-web+0.22.0+009+link-keyup-press.patch](react-native-web+0.22.0+009+link-keyup-press.patch)

- Reason:
  
    ```
    0.22.0 also presses `role="link"` elements on Enter keyup. `GenericPressable` already presses links without an href on keydown, so one Enter pressed them twice. The patch restores the link check from 0.21.4.
    ```
  
- Upstream PR/issue: 🛑, the double press comes from the App pressing links on keydown, which react-native-web doesn't do itself
- E/App issue: https://github.com/Expensify/App/issues/110666
- PR introducing patch: https://github.com/Expensify/App/pull/110944

### [react-native-web+0.22.0+010+image-get-size-without-decode.patch](react-native-web+0.22.0+010+image-get-size-without-decode.patch)

- Reason:
  
    ```
    0.22.0 makes `Image.getSize` wait for `image.decode()`, which unpacks the whole picture, before it returns the size. 0.21.4 returned it as soon as the size was known. The App asks for the size of picked and dropped photos one after another, so choosing several photos waited until each one was unpacked. The wait doesn't catch broken files either, because a failed decode counts as success. The patch returns the size when the file has loaded. `load` still waits for the decode, so pictures drawn by `Image` don't change.
    ```
  
- Upstream PR/issue: 🛑, not reported yet. The library's `master` still waits for the decode
- E/App issue: 🛑, to be linked once it exists
- PR introducing patch: https://github.com/Expensify/App/pull/111553
