# `react-native-device-info` patches

### [react-native-device-info+10.3.1+001+initial.patch](react-native-device-info+10.3.1+001+initial.patch)

- Reason:
  
    ```
    This patch adds new arch support. It deliberately renames the file before modifying it to avoid this known issue: https://github.com/ds300/patch-package/issues/518
    ```
  
- Upstream PR/issue: https://github.com/react-native-device-info/react-native-device-info/pull/1509
- E/App issue: https://github.com/Expensify/App/issues/8503
- PR introducing patch: https://github.com/Expensify/App/pull/13767

### [react-native-device-info+10.3.1+002+turbomodule.patch](react-native-device-info+10.3.1+002+turbomodule.patch)

- Reason:
  
    ```
    This patch adds new arch support.
    ```
  
- Upstream PR/issue: https://github.com/react-native-device-info/react-native-device-info/pull/1509
- E/App issue: https://github.com/Expensify/App/issues/8503
- PR introducing patch: https://github.com/Expensify/App/pull/13767

### [react-native-device-info+10.3.1+003+swiftpm-manifest.patch](react-native-device-info+10.3.1+003+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift), the public header folder it points to
    (include/, one header that forwards to the library's own) and the library's SwiftPM name
    (swiftpmConfig.name in package.json), so the library can be linked by React Native's SwiftPM
    tooling. Part of the migration from CocoaPods to Swift Package Manager. All three are taken from
    the upstream PR, which is not merged yet, with one difference: the manifest does not list
    ios/PrivacyInfo.xcprivacy as a resource, because 10.3.1 does not contain that file. The patch
    changes no source file and the podspec picks up neither Package.swift nor include/, so the
    CocoaPods build is not affected. It can be removed once the library is bumped to a release that
    contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/react-native-device-info/react-native-device-info/pull/1830
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109452
