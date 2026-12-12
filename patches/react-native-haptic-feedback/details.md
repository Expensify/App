# `react-native-haptic-feedback` patches

### [react-native-haptic-feedback+2.3.3+001+swiftpm-manifest.patch](react-native-haptic-feedback+2.3.3+001+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift), the public header folder it points to
    (include/, one header that forwards to the library's own) and the library's SwiftPM name
    (swiftpmConfig.name in package.json), so the library can be linked by React Native's SwiftPM
    tooling. Part of the migration from CocoaPods to Swift Package Manager. All three are taken
    unchanged from the upstream PR, which is not merged yet. The patch changes no source file and
    the podspec picks up neither Package.swift nor include/, so the CocoaPods build is not affected.
    It can be removed once the library is bumped to a release that contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/mkuczera/react-native-haptic-feedback/pull/171
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109439
