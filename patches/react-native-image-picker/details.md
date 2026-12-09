# `react-native-image-picker` patches

### [react-native-image-picker+7.1.2+001+allowedMimeTypes.patch](react-native-image-picker+7.1.2+001+allowedMimeTypes.patch)

- Reason:
  
    ```
    This patch updates picker to avoid showing svg images on android.
    ```
  
- Upstream PR/issue: The upstream PR has been merged. https://github.com/react-native-image-picker/react-native-image-picker/pull/2145
- E/App issue: https://github.com/Expensify/App/issues/26768
- PR introducing patch: https://github.com/Expensify/App/pull/27834


### [react-native-image-picker+7.1.2+002+callback-in-completion-block.patch](react-native-image-picker+7.1.2+002+callback-in-completion-block.patch)

- Reason:
  
    ```
    This patch fixes dispatch callback after dismissing modal.
    ```
  
- Upstream PR/issue: 🛑, commented in the App PR https://github.com/Expensify/App/pull/55011#issuecomment-3346267863
- E/App issue: https://github.com/Expensify/App/issues/54970
- PR introducing patch: https://github.com/Expensify/App/pull/55011

### [react-native-image-picker+7.1.2+003+compile-sdk-version.patch](react-native-image-picker+7.1.2+003+compile-sdk-version.patch)

- Reason: The picker must compile against the app's Android SDK to consume React Native and AndroidX AARs that require API 34 or higher.
- Upstream PR/issue: https://github.com/react-native-image-picker/react-native-image-picker/pull/2424
- E/App issue: https://github.com/Expensify/App/issues/101427
- PR introducing patch: https://github.com/Expensify/App/pull/108858

### [react-native-image-picker+7.1.2+004+swiftpm-manifest.patch](react-native-image-picker+7.1.2+004+swiftpm-manifest.patch)

- Reason:

    ```
    Adds a Swift Package Manager manifest (Package.swift) and the library's SwiftPM name
    (swiftpmConfig.name in package.json), so the library can be linked by React Native's SwiftPM
    tooling. Part of the migration from CocoaPods to Swift Package Manager. Both are taken from the
    upstream PR, which is not merged yet, with one difference: the manifest does not list
    PrivacyInfo.xcprivacy as a resource, because 7.1.2 does not contain that file. The patch also
    carries the upstream PR's change to ios/ImagePickerManager.h: when "RNImagePickerSpec.h" is not
    found, the codegen header is imported as <RNImagePickerSpec/RNImagePickerSpec.h>, which is where
    SwiftPM exposes it. Under CocoaPods the header is still found the old way, so the same import is
    used as before, and the podspec does not pick up Package.swift. The patch can be removed once the
    library is bumped to a release that contains the upstream PR.
    ```

- Upstream PR/issue: https://github.com/react-native-image-picker/react-native-image-picker/pull/2429
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109449
