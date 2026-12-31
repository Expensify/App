# `react-native-app-logs` patches

### [react-native-app-logs+0.3.1+001+swiftpm-manifest.patch](react-native-app-logs+0.3.1+001+swiftpm-manifest.patch)

- Reason:

    ```
    This patch adds a Package.swift manifest and swiftpmConfig in package.json, so React Native's
    Swift Package Manager integration can link the library without CocoaPods. A SwiftPM build
    exposes the Swift OSLogStoreHelper only through @import, which Objective-C++ cannot use, so a new
    Objective-C file, AppLogsStoreBridge, wraps it for AppLogs.mm. AppLogs.h falls back
    to <RNAppLogsSpec/RNAppLogsSpec.h>, the only path SwiftPM exposes for the codegen header. The
    AppLogs pod used by the NotificationServiceExtension is not part of the manifest and stays on
    CocoaPods.
    ```

- Upstream PR/issue: https://github.com/margelo/react-native-app-logs/pull/6
- E/App issue: https://github.com/Expensify/App/issues/110761
- PR introducing patch: https://github.com/Expensify/App/pull/110762
