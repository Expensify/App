# `react-native-webview` patches

### [react-native-webview+16.0.0+001+certificate-pinning.patch](react-native-webview+16.0.0+001+certificate-pinning.patch)

- Reason:
  
    ```
    Adds TrustKit certificate pinning validation to WKWebView's server-trust authentication challenge
    handler (didReceiveAuthenticationChallenge) in RNCWebViewImpl.m. WKWebView runs
    out-of-process and is not covered by TrustKit's NSURLSession delegate swizzling, so
    server-trust challenges for pinned domains are routed through TSKPinningValidator
    explicitly. Whether mismatches block the connection is controlled by kTSKEnforcePinning in
    CertificatePinning.swift. The block is compiled out in debug builds (#if !DEBUG) so local dev
    proxies and debugging tools keep working.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: 🛑

### [react-native-webview+16.0.0+002+certificate-pinning-android.patch](react-native-webview+16.0.0+002+certificate-pinning-android.patch)

- Reason:
  
    ```
    Adds certificate pinning monitoring to the Android WebView. Android WebView does not expose a
    server-trust challenge delegate like iOS WKWebView, so the patch calls
    WebViewCertificateMonitor.validateCertificate() via reflection from RNCWebViewClient.onPageFinished.
    The monitor extracts the X509 certificate from WebView.getCertificate(), computes the SPKI
    SHA-256 hash of the leaf public key, and reports mismatches to Sentry. This closes the
    monitor-mode gap where Android WebView traffic was unmonitored (unlike iOS which monitors via
    TrustKit in the +002 patch). In debug builds the monitor is not initialized so the reflection
    call is a no-op.
    ```
  
- Upstream PR/issue: 🛑
- E/App issue: 🛑
- PR introducing patch: 🛑

### [react-native-webview+16.0.0+003+swiftpm-manifest.patch](react-native-webview+16.0.0+003+swiftpm-manifest.patch)

- Reason:
  
    ```
    Adds a Swift Package Manager manifest (Package.swift) and declares the library's SwiftPM name
    (swiftpmConfig.name in package.json), so the library can be linked by React Native's SwiftPM
    tooling. Part of the migration from CocoaPods to Swift Package Manager. Both files are taken
    unchanged from the upstream PR, which is not merged yet. The patch changes no source file and
    the podspec does not pick up Package.swift, so the CocoaPods build is not affected. It can be
    removed once the library is bumped to a release that contains the upstream PR.
    ```
  
- Upstream PR/issue: https://github.com/react-native-webview/react-native-webview/pull/4050
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109425
