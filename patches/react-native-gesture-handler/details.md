# `react-native-gesture-handler` patches

### [react-native-gesture-handler+3.5.0+001+web-v3-component-types.patch](react-native-gesture-handler+3.5.0+001+web-v3-component-types.patch)

- Reason:

    ```
    On native, `v3/components/GestureComponents.d.ts` exports `TextInput` and `FlatList` both as values and as types,
    and `FlatList` takes a `ref`. The web declarations only export the values and leave `ref` out of `FlatList`, so
    `useRef<TextInput>` and `<FlatList ref={…}>` stop compiling once the web tsconfig resolves `.web.d.ts` files.
    The web `FlatList` spreads its props onto React Native's `FlatList`, so the ref already works at runtime.
    The patch adds the matching type exports and the `ref` prop.
    ```

- Upstream PR/issue: https://github.com/software-mansion/react-native-gesture-handler/pull/4739
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/105816

### [react-native-gesture-handler+3.5.0+002+android-child-touch-claim.patch](react-native-gesture-handler+3.5.0+002+android-child-touch-claim.patch)

- Reason:

    ```
    On Android every text input claims the touch as soon as the finger is down (`ReactEditText` calls
    `requestDisallowInterceptTouchEvent(true)`) and lets go once it knows its text has nowhere to scroll.
    `RNGestureHandlerDetectorView` cancels its gestures at the claim, so a swipe that starts on an input does nothing.
    With the patch a pan waits until the input lets go, and is cancelled if the input still holds the touch past the touch
    slop, so an input with long text still scrolls. Other gestures are cancelled at the claim as before.
    ```

- Upstream PR/issue: https://github.com/software-mansion/react-native-gesture-handler/pull/4782
- E/App issue: https://github.com/Expensify/App/issues/111672
- PR introducing patch: https://github.com/Expensify/App/pull/109864
