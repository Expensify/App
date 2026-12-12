# `react-native-config` patches

### [react-native-config+1.5.3+001+new-arch.patch](react-native-config+1.5.3+001+new-arch.patch)

- Reason:
  
    ```
    This patch adds support for the new architecture.
    ```
  
- Upstream PR/issue: https://github.com/lugg/react-native-config/pull/732
- E/App issue: Same as the PR.
- PR introducing patch: https://github.com/Expensify/App/pull/50059

### [react-native-config+1.5.3+002+swiftpm-manifest.patch](react-native-config+1.5.3+002+swiftpm-manifest.patch)

- Reason:

    ```
    Adds what React Native's SwiftPM tooling needs to link the library: a Swift Package Manager
    manifest (Package.swift), the two headers it points to (include/ with one header that forwards to
    the library's own, and spm-headers/ with one header that forwards to the codegen header), an
    autolinking plugin (spm/autolinking-plugin.js) and its registration with the library's SwiftPM
    name (swiftpmConfig in package.json). The plugin adds the "Config codegen" build phase, which under
    CocoaPods comes from the podspec, to the app target. Part of the migration from CocoaPods to Swift
    Package Manager. The four files are taken unchanged from the upstream PR, which is open. They fit
    this version because patch 001 already gives it the TurboModule sources the manifest is written
    for. The patch changes no source file and the podspec picks up none of the new files, so the
    CocoaPods build is not affected. It can be removed once the library is bumped to a release that
    contains the upstream PR.
    ```

- Upstream PR/issue: https://github.com/react-native-config/react-native-config/pull/923
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109586
