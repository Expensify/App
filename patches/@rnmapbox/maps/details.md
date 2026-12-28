# `@rnmapbox/maps` patches

### [@rnmapbox+maps+10.3.10+001+immediate-follow-camera-transition.patch](@rnmapbox+maps+10.3.10+001+immediate-follow-camera-transition.patch)

- Reason: Removes the long "fly-in from space" animation that plays the first time a `Camera` with `followUserLocation={true}` engages follow mode (used by `GPSMapView` on the GPS distance screen). When entering follow mode, `@rnmapbox/maps` calls the Mapbox viewport transition with no explicit transition argument, so the SDK uses its `DefaultViewportTransition`, which animates from the current camera (world view / zoom ~0) all the way in to the user. Because the JS layer discards `defaultStop`/`stop` while `followUserLocation` is true (`src/components/Camera.tsx`), there is no JS-only way to seed the start position or pick an animation mode — the only lever is the native transition itself.
- Solution: Adds an opt-in `followUserLocationUseImmediateTransition` prop to `Camera`. When `true`, entering follow mode uses `makeImmediateViewportTransition()` so the camera snaps straight to the follow state. When `false` (default), upstream behavior is preserved. `GPSMapViewContent` turns it on for the initial map load and clears it once the transition to `followPuck` succeeds, later re-engagements (center button, follow after clearing a route) animate as usual.
- Files changed:
  - `src/specs/RNMBXCameraNativeComponent.ts` and `lib/module/specs/RNMBXCameraNativeComponent.ts` — new codegen prop
  - `src/components/Camera.tsx` and `lib/typescript/src/components/Camera.d.ts` — new prop, passed through to the native component
  - `lib/module/components/Camera.js` — same prop pass-through in the compiled bundle. Since 10.3.2 the package has no `react-native` source entry and its exports map falls back to `lib/module`, so Metro bundles the compiled output, not `src`.
  - iOS — `ios/RNMBX/RNMBXCameraComponentView.mm` and `ios/RNMBX/RNMBXCamera.swift`
  - Android — `android/src/main/java/com/rnmapbox/rnmbx/components/camera/RNMBXCameraManager.kt` and `RNMBXCamera.kt`

- Upstream PR/issue: 🛑
- E/App issue: https://github.com/Expensify/App/pull/90169#issuecomment-4476930634
- PR introducing patch: https://github.com/Expensify/App/pull/91418

### [@rnmapbox+maps+10.3.10+002+swiftpm-manifest.patch](@rnmapbox+maps+10.3.10+002+swiftpm-manifest.patch)

- Reason:

    ```
    Adds a Swift Package Manager manifest (Package.swift), the files it points to (spm-headers/ and
    spm-support/) and the library's SwiftPM name (swiftpmConfig.name in package.json), so the
    library can be linked by React Native's SwiftPM tooling. Part of the migration from CocoaPods to
    Swift Package Manager. Upstream has no manifest for this tooling, so this one is written for
    10.3.10. SwiftPM cannot compile Swift and Objective-C++ in one target, so the manifest builds the
    library as three: RCTSwiftLog (Objective-C, used by the Swift code), the Swift code, and the
    Objective-C++ code. It takes the Mapbox SDK as Swift packages at the versions CocoaPods installs
    today (MapboxMaps 11.23.1, Turf 4.0.0).
    The split needs three more things:
    - spm-headers/rnmapbox_maps-Swift.h is a copy of the header Xcode generates for the Swift code,
      because the Objective-C++ target cannot see the generated one. It includes the property added
      by patch 001, so it has to be regenerated when 001 or the library's Swift API changes.
    - Six Swift classes exported with RCT_EXTERN_MODULE (RNMBXLocationModule, RNMBXLogging,
      RNMBXOfflineModule, RNMBXOfflineModuleLegacy, RNMBXSnapshotModule, RNMBXTileStoreModule) and
      the members they override become public: the Objective-C++ target refers to the classes, and
      a Release build does not export an internal class to another target.
    - ios/RNMBX/rnmapbox_maps-Swift.pre.h imports React/RCTEventEmitter.h, because four of those
      classes inherit from it and are now declared in the Swift header.
    No behaviour changes, and the podspec does not pick up the new files. The patch can be removed
    once the library is bumped to a release that ships its own Package.swift.
    ```

- Upstream PR/issue: https://github.com/rnmapbox/maps/pull/4476
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109623

### [@rnmapbox+maps+10.3.10+003+stop-location-updates-android.patch](@rnmapbox+maps+10.3.10+003+stop-location-updates-android.patch)

- Reason: On Android the phone kept looking up the location every second after the GPS distance map was closed, for as long as the app was open. `UserLocation` counted its start twice and its stop once, and a map whose `Camera` followed the user never counted its stop when it was removed. The patch can be removed once the library is bumped to 10.3.12 or later.
- Upstream PR/issue: https://github.com/rnmapbox/maps/pull/4407 and https://github.com/rnmapbox/maps/pull/4397 (both released in 10.3.12)
- E/App issue: TODO, will be linked once the issue exists
- PR introducing patch: https://github.com/Expensify/App/pull/111187
