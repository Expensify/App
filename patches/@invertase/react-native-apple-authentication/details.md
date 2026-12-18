# `@invertase/react-native-apple-authentication` patches

### [@invertase+react-native-apple-authentication+2.5.0+001+swiftpm-manifest.patch](@invertase+react-native-apple-authentication+2.5.0+001+swiftpm-manifest.patch)

- Reason:

    ```
    This patch adds a Package.swift manifest and swiftpmConfig in package.json, so React Native's
    Swift Package Manager integration can link the library without CocoaPods.
    ```

- Upstream PR/issue: https://github.com/invertase/react-native-apple-authentication/pull/396
- E/App issue: https://github.com/Expensify/App/issues/109610
- PR introducing patch: https://github.com/Expensify/App/pull/110038
