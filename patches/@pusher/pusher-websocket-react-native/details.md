# `@pusher/pusher-websocket-react-native` patches

### [@pusher+pusher-websocket-react-native+1.3.1+001+swiftpm-manifest.patch](@pusher+pusher-websocket-react-native+1.3.1+001+swiftpm-manifest.patch)

- Reason:

    ```
    This patch adds a Package.swift manifest and swiftpmConfig in package.json, so React Native's
    Swift Package Manager integration can link the library without CocoaPods. SwiftPM builds the
    Swift and Objective-C sources as two targets, so the Swift module class is public and imports React.
    ```

- Upstream PR/issue: https://github.com/pusher/pusher-websocket-react-native/pull/240
- E/App issue: https://github.com/Expensify/App/issues/109609
- PR introducing patch: https://github.com/Expensify/App/pull/109778
