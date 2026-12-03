# `react-native-plaid-link-sdk` patches

### [react-native-plaid-link-sdk+12.8.9+001+fix-oauth-hybrid-app-ios.patch](react-native-plaid-link-sdk+12.8.9+001+fix-oauth-hybrid-app-ios.patch)

- Reason:

    ```
    Fixes Plaid OAuth getting stuck in a retry loop on HybridApp iOS (e.g.
    Banco Santander ES). HybridApp routes the bank's universal-link return
    through JS Linking, so LinkKit never sees the callback URL and re-fires
    OAuth after its internal timeout. The patch exposes [PLKHandler
    resumeAfterTermination:] to JS so we can forward the URL back into the SDK.

    The patch:
    1. Adds RCT_EXPORT_METHOD(continueFromRedirectUri:) to RNLinksdk.mm.
    2. Tracks the active module via a static sSharedInstance, set when
       createPlaidLink succeeds and cleared whenever the handler is released
       (releaseCurrentSession, or the HANDOFF event after Link was dismissed),
       so the forwarder can resolve the correct handler.
    3. Adds the matching continueFromRedirectUri Spec entry to
       src/fabric/NativePlaidLinkModuleiOS.ts (required on New Architecture
       so the TurboModule codegen exposes the method to JS).
    ```

- Upstream PR/issue: -
- E/App issue: https://github.com/Expensify/App/issues/87757
- PR introducing patch: https://github.com/Expensify/App/pull/88534

### [react-native-plaid-link-sdk+12.8.9+002+rn088-ios-event-emitter-import.patch](react-native-plaid-link-sdk+12.8.9+002+rn088-ios-event-emitter-import.patch)

- Reason:

    ```
    The React Native 0.88 prebuilt React framework exposes RCTEventEmitter.h
    through the React namespace. Import it as <React/RCTEventEmitter.h> so
    both standalone and HybridApp iOS builds can compile the Plaid module.
    ```

- Upstream PR/issue: Not fixed in v12 (the unqualified import is still present in `12.8.9`). [Issue #675](https://github.com/plaid/react-native-plaid-link-sdk/issues/675#issuecomment-2273991782) was closed without an upstream patch; Plaid suggested the qualified import as a workaround. [Version `13.0.0`](https://github.com/plaid/react-native-plaid-link-sdk/releases/tag/v13.0.0) rewrote the SDK on Expo Modules and removed `RNLinksdk.h` entirely. Keep this patch on v12 and drop it when migrating to v13 or later.
- E/App issue: https://github.com/Expensify/App/issues/108096
- PR introducing patch: https://github.com/Expensify/App/pull/108111
