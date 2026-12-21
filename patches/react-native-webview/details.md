# `react-native-webview` patches

### [react-native-webview+16.0.0+001+swiftpm-manifest.patch](react-native-webview+16.0.0+001+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift) and declares the library's SwiftPM name
    (swiftpmConfig.name in package.json), so the library can be linked by React Native's SwiftPM
    tooling. Part of the migration from CocoaPods to Swift Package Manager. Both files are taken
    unchanged from the upstream PR, which is not merged yet. The patch changes no source file and
    the podspec does not pick up Package.swift, so the CocoaPods build is not affected. It can be
    removed once the library is bumped to a release that contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/react-native-webview/react-native-webview/pull/4050
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109425
