# `react-native-advanced-input-mask` patches

### [react-native-advanced-input-mask+1.4.6+001+rn088-remove-RCTBaseTextInputView-import.patch](react-native-advanced-input-mask+1.4.6+001+rn088-remove-RCTBaseTextInputView-import.patch)

- Reason:

    ```
    React Native 0.87 removed the Paper text-input views from React-Core, including the
    `React/RCTBaseTextInputView.h` header. The Swift bridging header imports it without using it, so the
    iOS build fails on RN 0.87+. Dropping the unused import is enough.
    ```

- Upstream PR/issue: https://github.com/IvanIhnatsiuk/react-native-advanced-input-mask/pull/155 (same change, open).
- E/App issue: https://github.com/Expensify/App/issues/101427
- PR introducing patch: https://github.com/Expensify/App/pull/101739

### [react-native-advanced-input-mask+1.4.6+002+swiftpm-manifest.patch](react-native-advanced-input-mask+1.4.6+002+swiftpm-manifest.patch)

- Reason:

    ```
    Adds a Swift Package Manager manifest (Package.swift), the support files it needs (spm-headers/
    and spm-support/) and the library's SwiftPM name (swiftpmConfig.name in package.json), so the
    library can be linked by React Native's SwiftPM tooling. Part of the migration from CocoaPods to
    Swift Package Manager. Upstream has no manifest, so this one is written for 1.4.6. SwiftPM cannot
    compile Swift and Objective-C++ in one target, so the manifest builds the library as two: the
    Swift code and the Objective-C++ code. It takes the input mask fork as a Swift package from the
    repository and tag of the ForkInputMask pod (7.3.3).
    The split needs four more things:
    - spm-support/ForkInputMask re-exports the fork's module. Its Swift package calls the module
      InputMask, while the pod and the library's sources call it ForkInputMask.
    - spm-support/Imports.swift imports React for the Swift code, which gets it from the pod's
      umbrella header under CocoaPods.
    - spm-headers/ holds an empty stand-in for the generated Swift header, which the Objective-C++
      target cannot see and does not need, and a header that forwards "RCTFabricComponentsPlugins.h"
      to <React/RCTFabricComponentsPlugins.h>.
    - Two Swift classes (AdvancedTextInputMaskDecoratorView and
      AdvancedTextInputMaskDecoratorViewManager) are marked @usableFromInline: the Objective-C++
      target refers to them, and a Release build does not export an internal class to another
      target. The attribute exports the symbols and leaves the classes internal. Making them public
      is not an option: they would then be declared in the generated Swift header, which breaks the
      CocoaPods build.
    No behaviour changes, and the podspec does not pick up the new files. The patch can be removed
    once the library is bumped to a release that ships its own Package.swift.
    ```

- Upstream PR/issue: https://github.com/IvanIhnatsiuk/react-native-advanced-input-mask/pull/160
- E/App issue: https://github.com/Expensify/App/issues/110034
- PR introducing patch: https://github.com/Expensify/App/pull/110033
