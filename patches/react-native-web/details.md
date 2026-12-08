# `react-native-web` patches

### [react-native-web+0.21.4+001+initial.patch](react-native-web+0.21.4+001+initial.patch)

- Reason:
  
    ```
    It applies several fixes to inverted lists, which are used in some places in E/App.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/24482

### [react-native-web+0.21.4+002+fixLastSpacer.patch](react-native-web+0.21.4+002+fixLastSpacer.patch)

- Reason:
  
    ```
    Fixes VirtualizedList logic to only apply tail spacer constraints when the spacer is actually at the end of the list.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/32843

### [react-native-web+0.21.4+004+fixPointerEventDown.patch](react-native-web+0.21.4+004+fixPointerEventDown.patch)

- Reason:
  
    ```
    Fixes JS console error when right-clicking in the App.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/38494

### [react-native-web+0.21.4+005+osr-improvement.patch](react-native-web+0.21.4+005+osr-improvement.patch)

- Reason:
  
    ```
    Fixes `onStartReached` callback being triggered more than it should due to re-triggering on list content size change.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: 

### [react-native-web+0.21.4+006+modal.patch](react-native-web+0.21.4+006+modal.patch)

- Reason:
  
    ```
    Removes the library's focus trap implementation and allows customizing zIndex of the modal. App can handle focus trapping and zIndex management on its own, allowing it to have custom implementation and fixes.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/39520 and https://github.com/Expensify/App/pull/76277

### [react-native-web+0.21.4+008+fix-nested-flatlist-scroll-on-web.patch](react-native-web+0.21.4+008+fix-nested-flatlist-scroll-on-web.patch)

- Reason:
  
    ```
    Adds a logic to conditionally call `preventDefault()` only on the scroll container that matches the gesture’s axis (and nesting/inversion state), instead of unconditionally, so nested FlatLists — especially orthogonal (H-in-V or V-in-H) and inverted — can both receive events and scroll correctly.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/60174

### [react-native-web+0.21.4+009+fix-two-direction-scroll-on-web.patch](react-native-web+0.21.4+009+fix-two-direction-scroll-on-web.patch)

- Reason:
  
    ```
    Ensures that web implementation of inverted FlatList scrolls in only one direction at a time by comparing X and Y deltas, then choosing the direction with the bigger delta.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: https://github.com/Expensify/App/pull/60340

### [react-native-web+0.21.4+010+fullstory-support.patch](react-native-web+0.21.4+010+fullstory-support.patch)

- Reason:
  
    ```
    Adds support for Fullstory props to `Text`, `TextInput`, `TouchableWithoutFeedback` and `View` components, eliminating the need to use hacky workarounds to apply Fullstory masking/metadata properties to them.
    ```
  
- Upstream PR/issue: The patch isn't something we can apply to upstream because we are specifically allowing custom props used by Fullstory to be forwarded to their respective DOM elements.
- E/App issue: As explained above the current solution can't be applied to upstream because it's tailored to Fullstory needs.
- PR introducing patch: https://github.com/Expensify/App/pull/67552

### [react-native-web+0.21.4+011+fix-overscroll-recoil.patch](react-native-web+0.21.4+011+fix-overscroll-recoil.patch)

- Reason:
  
    ```
    Fixes the perceived overscroll recoil or rubber band effect at the edges of inverted flatlists.
    ```
  
- Upstream PR/issue: This was a patch on top of patches 008 and 009 of react-native-web.
- E/App issue: https://github.com/Expensify/App/issues/66821
- PR introducing patch: https://github.com/Expensify/App/pull/69820

### [react-native-web+0.21.4+012+submitBehavior-support.patch](react-native-web+0.21.4+012+submitBehavior-support.patch)

- Reason:
    ```
    Adds support for the `submitBehavior` prop in TextInput component for web.
    React Native deprecated `blurOnSubmit` in favor of `submitBehavior` (React Native 0.73+),
    but React Native Web doesn't natively support this prop. This patch implements the web
    equivalent behavior, mapping `submitBehavior` values ('submit', 'blurAndSubmit', 'newline')
    to the appropriate keyboard handling logic while maintaining backwards compatibility with
    the deprecated `blurOnSubmit` prop.
    ```
- Upstream PR/issue: https://github.com/necolas/react-native-web/issues/2817
- E/App issue: https://github.com/Expensify/App/issues/73782
- PR introducing patch: https://github.com/Expensify/App/pull/76332

### [react-native-web+0.21.4+013+fix-select-responder-termination.patch](react-native-web+0.21.4+013+fix-select-responder-termination.patch)

- Reason:
  
    ```
    Fixes premature termination of active gesture responders when a 'select' event is dispatched with a collapsed selection (e.g. caret repositioning or programmatic cursor movement in TextInput). Previously, any 'select' event unconditionally returned true in hasValidSelection(), terminating active responders even when no text range was selected. This patch checks target.selectionStart and target.selectionEnd so only non-collapsed text selections terminate the active responder, while failing open safely if selection coordinates cannot be determined.
    ```
  
- Upstream PR/issue: https://github.com/necolas/react-native-web/pull/2891
- E/App issue: https://github.com/Expensify/App/issues/103760
- PR introducing patch: https://github.com/Expensify/App/pull/103460

### [react-native-web+0.21.4+014+measure-onlayout-from-offset-parent.patch](react-native-web+0.21.4+014+measure-onlayout-from-offset-parent.patch)

- Reason:
  
    ```
    Every onLayout measures its view with UIManager.measure, which walks every offsetParent above the view twice to get x/y. On a long Spend list that is ~380 views and ~40 levels each, every time the list lays out. When the parent is the view's offsetParent (most views), x/y come straight from it. left/top are only worked out if read. The values are the same as UIManager.measure.
    ```
  
- Upstream PR/issue: 🛑, upstream PR to be opened.
- E/App issue: 🛑
- PR introducing patch: 🛑
