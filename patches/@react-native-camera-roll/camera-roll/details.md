# `@react-native-camera-roll/camera-roll` patches

### [@react-native-camera-roll+camera-roll+7.4.0+001+asset.patch](@react-native-camera-roll+camera-roll+7.4.0+001+asset.patch)

- Reason:
  
    ```
    This patch fixes displaying error message when image has been downloaded.
    ```
  
- Upstream PR/issue: https://github.com/react-native-cameraroll/react-native-cameraroll/issues/575
- E/App issue: https://github.com/Expensify/App/issues/36870
- PR introducing patch: https://github.com/Expensify/App/pull/37316

### [@react-native-camera-roll+camera-roll+7.4.0+002+spm-package-swift.patch](@react-native-camera-roll+camera-roll+7.4.0+002+spm-package-swift.patch)

- Reason:

    ```
    This patch adds a Package.swift manifest and swiftpmConfig in package.json, so React Native's
    Swift Package Manager integration can link the library without CocoaPods.
    ```

- Upstream PR/issue: https://github.com/react-native-cameraroll/react-native-cameraroll/pull/780
- E/App issue: https://github.com/Expensify/App/issues/109611
- PR introducing patch: Not opened yet.
