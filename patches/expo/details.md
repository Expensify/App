# `expo` patches

### [expo+58.0.14+001+keep-web-style-augmentation-out-of-types-entry.patch](expo+58.0.14+001+keep-web-style-augmentation-out-of-types-entry.patch)

- Reason:

    ```
    `expo/types` imports `./react-native-web`, which augments React Native's `ViewStyle`, `TextStyle` and `ImageStyle`
    with web-only style keys. Its value types disagree with each other and with React Native's Strict TypeScript API
    (`ViewStyle.userSelect` is `string` while `TextStyle.userSelect` is a union, `transitionDuration` accepts a number
    on one interface only), so a `ViewStyle` stops being assignable to the style union `StyleSheet.create` accepts.
    `expo/build/winter/runtime.native.d.ts` imports `expo/types`, so every program that resolves `.native` files loads
    the augmentation. The patch removes the import from the types entry. The app declares the web-only style keys it
    uses in `src/types/modules/react-native-web-augmentation.ts`.
    ```

- Upstream PR/issue: https://github.com/expo/expo/issues/51747, fixed by https://github.com/expo/expo/pull/51805 (released in `expo@58.0.16`). Removing the patch needs that version, and `src/types/modules/react-native-web-augmentation.ts` has to stop declaring the style keys Expo's augmentation declares, because the two conflict once the import is back.
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/107739
