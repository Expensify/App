# `@react-native-firebase/app` patches

### [@react-native-firebase+app+22.2.1+001+hybrid-app.patch](@react-native-firebase+app+22.2.1+001+hybrid-app.patch)

- Reason: The patch adapts `@react-native-firebase/app`'s build process to work reliably in our custom environment.
- Upstream PR/issue: Since this is tightly coupled to our specific Gradle configuration, it's not appropriate for upstream inclusion.
- E/App issue: This patch will remain in place to maintain compatibility with our build setup.
- PR introducing patch: N/A

### [@react-native-firebase+app+22.2.1+002+swiftpm-autolinking-plugin.patch](@react-native-firebase+app+22.2.1+002+swiftpm-autolinking-plugin.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager autolinking plugin (spm/build/, declared as
    swiftpmConfig.autolinkingPlugin in package.json), so the library can be linked by React Native's
    SwiftPM tooling. Part of the migration from CocoaPods to Swift Package Manager. The library ships no
    Package.swift: on every sync the plugin writes one generated package, ReactNativeFirebase, with a
    target for each installed @react-native-firebase package, pins firebase-ios-sdk at the version in
    sdkVersions, and adds the "[RNFB] Core Configuration" build phase, which under CocoaPods comes from
    react-native.config.js. The plugin is the one of the upstream PR, which is open, compiled from its
    TypeScript sources at commit 877c2157. It has three additions that this version needs and later
    releases do not: sdkVersions.ios.firebaseSpmUrl in package.json, the FirebaseCore product for a
    podspec without a firebase_dependency(...) line, and a generated header that forwards
    <Firebase/Firebase.h> to the SDK's <Firebase.h>. Each is marked "Not in the upstream plugin" in the
    code. The patch changes no source file and no podspec, and the podspec picks up none of the new
    files, so the CocoaPods build is not affected. It works only together with patch 002 of
    @react-native-firebase/analytics. Both can be removed once the library is bumped to a release that
    contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/invertase/react-native-firebase/pull/9426
- E/App issue: 🛑 TODO
- PR introducing patch: 🛑 TODO
