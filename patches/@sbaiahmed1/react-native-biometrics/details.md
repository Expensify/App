# `@sbaiahmed1/react-native-biometrics` patches

### [@sbaiahmed1+react-native-biometrics+0.15.0+001+swiftpm-manifest.patch](@sbaiahmed1+react-native-biometrics+0.15.0+001+swiftpm-manifest.patch)

- Reason:

    ```
    Adds a Swift Package Manager manifest (Package.swift), an empty public header folder for it
    (spm-headers/public) and the library's SwiftPM name (swiftpmConfig.name in package.json), so the
    library can be linked by React Native's SwiftPM tooling. Part of the migration from CocoaPods to
    Swift Package Manager. The manifest is written for 0.15.0. Upstream has merged its own SwiftPM
    support, but on top of a rewrite of the iOS code that is not in any release, so its manifest
    does not fit this version. The package, product and target names are the same as upstream's.
    SwiftPM cannot compile Swift and Objective-C++ in one target, so the manifest builds the library
    as two. Because of that the patch also makes the ReactNativeBiometrics class and the members it
    overrides public in ios/ReactNativeBiometrics.swift: the Objective-C++ target refers to the
    class, and a Release build does not export an internal class to another target. No behaviour
    changes, and the podspec does not pick up the new files. The patch can be removed once the
    library is bumped to a release that ships its own Package.swift.
    ```

- Upstream PR/issue: https://github.com/sbaiahmed1/react-native-biometrics/pull/118
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109472
