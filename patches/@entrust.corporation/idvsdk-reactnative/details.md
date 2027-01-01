# `@entrust.corporation/idvsdk-reactnative` patches

### [@entrust.corporation+idvsdk-reactnative+100.13.0+001+swiftpm-manifest.patch](@entrust.corporation+idvsdk-reactnative+100.13.0+001+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift), a support folder for it (spm-headers/) and
    the library's SwiftPM name (swiftpmConfig.name in package.json), so the library can be linked by
    React Native's SwiftPM tooling. Part of the migration from CocoaPods to Swift Package Manager.
    Upstream has no manifest, so this one is written for 100.13.0. SwiftPM cannot compile Swift and
    Objective-C++ in one target, so the manifest builds the library as two: the Swift code and the
    Objective-C++ code. The seven frameworks in Frameworks/, which the podspec lists under
    vendored_frameworks, become binary targets.
    The patch needs two more things:
    - spm-headers/RNEntrustIDV-Swift.h stands in for the generated Swift header, which the
      Objective-C++ target cannot see under SwiftPM. It declares the one Swift class that
      ios/RNEntrustIDV.mm uses (EntrustIDVHandler), the way the generated header does, and has to
      follow ios/EntrustIDVHandler.swift when the library is bumped.
    - A .gitignore file in both slices of three frameworks (EntrustCaptureAPI, TranslationKeys and
      UITokens). Entrust signed these frameworks with that file inside and the npm package leaves it
      out, so their code signature does not verify and Xcode refuses them as binary targets ("The
      signature of EntrustCaptureAPI.xcframework cannot be verified"). The six files are those of
      Entrust's native SDK 100.19.0, whose frameworks this version bundles, and their hashes equal
      the ones sealed in the signature. CocoaPods does not check the signature; it copies the files
      into the app together with the frameworks.
    No source file changes, and the podspec does not pick up Package.swift or spm-headers/. The patch
    works only together with the manifest patches of the three step packages
    (@entrust.corporation/idvsdk-reactnative-device-security, -document and -welcome), whose
    frameworks load only next to the ones here. It stays until Entrust ships a manifest.
    ```
  
- Upstream PR/issue: None. The library's source is not public: its repository, https://github.com/EntrustCorporation/IdvSDK-ReactNative, holds only a sample app, so there is nowhere to open a PR.
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/110051
