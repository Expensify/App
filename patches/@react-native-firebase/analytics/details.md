# `@react-native-firebase/analytics` patches

### [@react-native-firebase+analytics+22.2.1+001+hybrid-app.patch](@react-native-firebase+analytics+22.2.1+001+hybrid-app.patch)

- Reason: The patch adapts `@react-native-firebase/analytics`'s build process to work reliably in our custom environment.
- Upstream PR/issue: Since this is tightly coupled to our specific Gradle configuration, it's not appropriate for upstream inclusion.
- E/App issue: This patch will remain in place to maintain compatibility with our build setup.
- PR introducing patch: N/A

### [@react-native-firebase+analytics+22.2.1+002+swiftpm-autolinking-plugin.patch](@react-native-firebase+analytics+22.2.1+002+swiftpm-autolinking-plugin.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager autolinking plugin that returns nothing (spm-autolinking-plugin.js,
    declared as swiftpmConfig.autolinkingPlugin in package.json). It tells React Native's SwiftPM
    tooling not to look for a Package.swift in this library: the plugin of @react-native-firebase/app
    (patch 002 there) builds it, as a target of the generated ReactNativeFirebase package. Part of the
    migration from CocoaPods to Swift Package Manager. Both files are taken unchanged from the upstream
    PR, which is open. The patch changes no source file and no podspec, and the podspec picks up
    neither new file, so the CocoaPods build is not affected. It works only together with patch 002 of
    @react-native-firebase/app. Both can be removed once the library is bumped to a release that
    contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/invertase/react-native-firebase/pull/9426
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109863
