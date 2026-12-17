# `react-native-share` patches

### [react-native-share+11.0.2+001+swiftpm-manifest.patch](react-native-share+11.0.2+001+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift), the headers it points to (include/ with
    one header that forwards to the library's own, spm-headers/ with one header that forwards to the
    codegen header, and react-native-spm-prefix.h, which imports Foundation and UIKit like the
    CocoaPods prefix header) and the library's SwiftPM name (swiftpmConfig.name in package.json), so
    the library can be linked by React Native's SwiftPM tooling. Part of the migration from CocoaPods
    to Swift Package Manager. All of it is taken unchanged from the upstream PR, which is merged but
    not in a release yet. The patch changes no source file and the podspec picks up none of the new
    files, so the CocoaPods build is not affected. It can be removed once the library is bumped to a
    release that contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/react-native-share/react-native-share/pull/1785
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109460
