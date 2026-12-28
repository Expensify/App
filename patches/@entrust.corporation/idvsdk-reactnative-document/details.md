# `@entrust.corporation/idvsdk-reactnative-document` patches

### [@entrust.corporation+idvsdk-reactnative-document+100.13.0+001+swiftpm-manifest.patch](@entrust.corporation+idvsdk-reactnative-document+100.13.0+001+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift) and the library's SwiftPM name
    (swiftpmConfig.name in package.json), so the library can be linked by React Native's SwiftPM
    tooling. Part of the migration from CocoaPods to Swift Package Manager. Upstream has no manifest, so
    this one is written for 100.13.0. The package has no sources: the manifest turns the two frameworks
    in Frameworks/ (Document and AnalyticsEventsDocument), which the podspec lists under
    vendored_frameworks, into binary targets. No source file and no podspec changes, so the CocoaPods
    build is not affected. The patch works only together with the manifest patch of
    @entrust.corporation/idvsdk-reactnative, whose frameworks this package needs at runtime. It stays
    until Entrust ships a manifest.
    ```
  
- Upstream PR/issue: None. The library's source is not public: its repository, https://github.com/EntrustCorporation/IdvSDK-ReactNative, holds only a sample app, so there is nowhere to open a PR.
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/110051
