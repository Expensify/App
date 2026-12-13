# `react-native-pdf` patches

### [react-native-pdf+7.0.2+001+fix-onPressLink-android.patch](react-native-pdf+7.0.2+001+fix-onPressLink-android.patch)

- Reason:

    ```
    This patch fixes the onPressLink callback not working on Android by upgrading the pdfiumandroid library from version 1.0.32 to 1.0.35.
    
    The onPressLink prop works correctly on iOS but was broken on Android due to a bug in the older pdfiumandroid library.
    Version 1.0.35 includes fixes for link handling that make the callback work properly.
    ```
  
- Upstream PR/issue: https://github.com/wonday/react-native-pdf/issues/464, https://github.com/wonday/react-native-pdf/issues/983, https://github.com/wonday/react-native-pdf/issues/533
- E/App issue: https://github.com/Expensify/App/issues/73253
- PR introducing patch: https://github.com/Expensify/App/pull/75333


### [react-native-pdf+7.0.2+002+fix-pdf-crash-already-closed-android.patch](react-native-pdf+7.0.2+002+fix-pdf-crash-already-closed-android.patch)

- Reason:

    ```
    This patch fixes a fatal Android crash (java.lang.IllegalStateException: Already closed) that occurs when users navigate away from a PDF while it's still rendering.

    The crash is caused by a race condition between the background rendering thread and the main thread during component unmount. The fix sets AlreadyClosedBehavior.IGNORE via pdfiumandroid's global config, so that attempts to close already-closed resources are silently ignored instead of throwing.
    ```

- Upstream PR/issue: https://github.com/wonday/react-native-pdf/issues/976, https://github.com/wonday/react-native-pdf/issues/882, https://github.com/wonday/react-native-pdf/issues/830, https://github.com/wonday/react-native-pdf/pull/999
- E/App issue: https://github.com/Expensify/App/issues/82570
- PR introducing patch: https://github.com/Expensify/App/pull/82628


### [react-native-pdf+7.0.2+003+disable-topchange-coalescing-android.patch](react-native-pdf+7.0.2+003+disable-topchange-coalescing-android.patch)

- Reason:

    ```
    This patch prevents Android Fabric from coalescing react-native-pdf's shared topChange events.

    react-native-pdf sends loadComplete and pageChanged through the same topChange event name. Under Fabric, TopChangeEvent inherited React Native's default coalescing behavior, so pageChanged could replace loadComplete for the same PDF view before JS received it. That broke the onLoadComplete contract for hidden PDF validation renders. Marking the event as non-coalescible preserves both native callbacks in JS without adding an app-level success fallback.
    ```

- Upstream PR/issue: https://github.com/wonday/react-native-pdf/issues/1009, https://github.com/wonday/react-native-pdf/pull/1011
- E/App issue: https://github.com/Expensify/App/issues/81225
- PR introducing patch: https://github.com/Expensify/App/pull/87416


### [react-native-pdf+7.0.2+004+point-pdfiumandroid-to-already-closed-fix.patch](react-native-pdf+7.0.2+004+point-pdfiumandroid-to-already-closed-fix.patch)

- Reason:

    ```
    This patch completes the "Already closed" crash fix that patch 002 started.

    Patch 002 sets AlreadyClosedBehavior.IGNORE so a render that races with PDF view teardown is ignored instead of throwing. That config is only honored by pdfiumandroid methods that route their closed-state check through handleAlreadyClosed(). In io.legere:pdfiumandroid 1.0.35, PdfDocument.openPage()/openTextPage() are the only document methods that do NOT use that helper — they guard with an unconditional check(!isClosed) { "Already closed" } that always throws, regardless of the configured behavior. PdfiumCore.renderPageBitmap() calls openPage(), and the barteksc RenderingHandler only catches PageRenderingException, so the IllegalStateException is uncaught on the renderer thread and crashes the app.

    Since io.legere:pdfiumandroid is a published artifact (not vendored into node_modules), it cannot be patched with patch-package directly. Instead this patch makes react-native-pdf's Android build.gradle depend on a JitPack fork that makes openPage()/openTextPage() honor handleAlreadyClosed() like every other PdfDocument method, and excludes the io.legere:pdfiumandroid that com.github.zacharee:AndroidPdfViewer pulls in transitively. The exclude is required: the fork is published under a different Maven coordinate (com.github.Expensify:PdfiumAndroidKt) but ships the same io.legere.pdfiumandroid.* classes, so without it both the original (via AndroidPdfViewer) and the fork land on the classpath and the build fails :checkDuplicateClasses. AndroidPdfViewer links against the fork's identical classes unchanged. With IGNORE set, openPage()/openTextPage() return a page bound to the closed document whose operations all no-op via the existing doc.isClosed guards, so the closed-document render is silently dropped instead of crashing.

    The fork also replaces the prebuilt libpdfium.so files that 1.0.35 ships, which date from August 2025, with PDFium 160.0.8193.0 (branch chromium/8193) from bblanchon/pdfium-binaries, and updates the PDFium headers to match. This picks up the PDFium fixes made since August 2025, which no published 1.0.x release of pdfiumandroid includes, so keep PDFium at this version or newer whenever the pin changes. Every PDFium function that the fork's JNI layer calls has the same signature in this version. Upstream no longer publishes 1.0.x releases, so the pin can be dropped once react-native-pdf can move to an upstream pdfiumandroid release that has both the Kotlin fix and PDFium binaries at least this new. That move likely needs a newer AndroidPdfViewer too.
    ```

- Fork: https://github.com/Expensify/PdfiumAndroidKt/commit/7d95aca33e7912f04d6d50536d14a44c74e938b2 (branch `expensify/1.0.35`, tag `expensify-pdfium-chromium-8193-v1`). It builds on https://github.com/Expensify/PdfiumAndroidKt/commit/e6c06c2905d1adf8b76f28c7440a2006033ca4c8 (tag `expensify-already-closed-fix-v1`), which carries the Kotlin fix.
- PDFium binaries: https://github.com/bblanchon/pdfium-binaries/releases/tag/chromium%2F8193. Each archive passes `gh attestation verify --repo bblanchon/pdfium-binaries`. SHA-256 of each `libpdfium.so`:
    - arm64-v8a: `b3f33d0b952bd6b666885a8f8e600bd8fdb58e9a4cf67d2e335ecb8fd20cf6ff`
    - armeabi-v7a: `757235b6f2ce0bdce77ed6295d1f525134488197947ec60aa8575a02677b06c2`
    - x86: `22a1ad9217803b7450f0aa404fabd0d05f25c14769267afbfba7e4b95d175b00`
    - x86_64: `3d5d6ca3dd658ec50b23dc0bd5c775cf1e2e80a8afe07d9ee8137150bfbe71e4`
- Upstream library: https://github.com/johngray1965/PdfiumAndroidKt
- E/App issue: https://github.com/Expensify/App/issues/93839
- E/E issue for the PDFium update: https://github.com/Expensify/Expensify/issues/710044
- PR introducing patch: https://github.com/Expensify/App/pull/94894


### [react-native-pdf+7.0.2+005+report-full-page-count-single-page-android.patch](react-native-pdf+7.0.2+005+report-full-page-count-single-page-android.patch)

- Reason:

    ```
    This patch makes onLoadComplete report the document's real page count on Android when singlePage is set.

    With singlePage, Android restricts the viewer to one page (configurator.pages(page - 1)), so loadComplete receives numberOfPages = 1 even for a multi-page PDF. iOS already reports the full count in the same mode. The patch reads the real count with Android's PdfRenderer (the same API the library uses for enableRTL) and sends it instead. It only changes the reported count; the viewer still renders just the first page. If PdfRenderer can't open the file (for example, a password-protected PDF), it falls back to the loaded page count.
    ```

- Upstream PR/issue: https://github.com/wonday/react-native-pdf/issues/674
- E/App issue: https://github.com/Expensify/App/issues/101895
- PR introducing patch: https://github.com/Expensify/App/pull/102389


### [react-native-pdf+7.0.2+006+fix-scale-changed-on-resize.patch](react-native-pdf+7.0.2+006+fix-scale-changed-on-resize.patch)

- Reason:

    ```
    This patch stops onScaleChanged on Android from reporting a zoom change when the PDF view is resized, e.g. when rotating the device between portrait and landscape.

    Android reported the scale as the drawn page width divided by the page width of the first draw. A resize changes the page width, so after rotating the scale was reported as e.g. 2 or 0.5 even though the user didn't zoom. The patch reports the viewer's zoom (getZoom()) instead, which is relative to the page size fitted to the current view size, and only emits the event when the zoom changes. This matches iOS, which recalculates its base scale factor for the new view size on every resize.

    In the attachment carousel a scale different from 1 is treated as zoomed in, which hid the carousel arrows and disabled swiping between attachments after rotating.
    ```

- Upstream PR/issue: https://github.com/wonday/react-native-pdf/pull/1050, https://github.com/wonday/react-native-pdf/issues/1049
- E/App issue: https://github.com/Expensify/App/issues/103207
- PR introducing patch: https://github.com/Expensify/App/pull/103781


### [react-native-pdf+7.0.2+007+fix-cancel-download-task.patch](react-native-pdf+7.0.2+007+fix-cancel-download-task.patch)

- Reason:

    ```
    This patch fixes an unhandled "TypeError: undefined is not a function" from `this.lastRNBFTask.cancel()` when the PDF source changes while a download is still running, e.g. when the encrypted auth token in a receipt URL is refreshed after reauthentication.

    `_downloadFile` stored the promise returned by `.catch()` in `lastRNBFTask` instead of the react-native-blob-util task, so it had no `cancel()`. `componentDidUpdate` then loaded the new source without canceling, and the next `_downloadFile` called `lastRNBFTask.cancel()` and threw. `_prepareFile` doesn't await `_downloadFile`, so the error became an unhandled promise rejection.

    The patch stores the task itself and checks `cancel()` before calling it. Each download gets an id, and a canceled or replaced download ignores its result, so a cancellation isn't reported to `onError` and an old download can't replace the current PDF. `componentDidUpdate` loads the new source right away instead of in the cancel callback, which react-native-blob-util doesn't call when the request has already finished. A failed download is now reported to `onError` once, instead of also being copied to the cache and shown. A cache check that ends after the source changed is ignored too, so it can't start a download of the old source that cancels the new one.
    ```

- Upstream PR/issue: https://github.com/wonday/react-native-pdf/pull/1057. Since 7.0.5, react-native-pdf stores the cancelable task (https://github.com/wonday/react-native-pdf/pull/1031) but still reports a canceled download to `onError`. This patch can be dropped once #1057 is released.
- E/App issue: https://github.com/Expensify/App/issues/106338
- PR introducing patch: https://github.com/Expensify/App/pull/106351


### [react-native-pdf+7.0.2+008+swiftpm-manifest.patch](react-native-pdf+7.0.2+008+swiftpm-manifest.patch)

- Reason:

    ```
    Adds a Swift Package Manager manifest (Package.swift), the prefix header it passes to the compiler
    (react-native-spm-prefix.h, the same Foundation and UIKit imports that CocoaPods adds by default)
    and the library's SwiftPM name (swiftpmConfig.name in package.json), so the library can be linked
    by React Native's SwiftPM tooling. Part of the migration from CocoaPods to Swift Package Manager.
    All three are taken unchanged from the upstream PR, which is not merged yet. The patch changes no
    source file and the podspec picks up neither Package.swift nor the prefix header, so the CocoaPods
    build is not affected. It can be removed once the library is bumped to a release that contains the
    upstream PR.
    ```

- Upstream PR/issue: https://github.com/wonday/react-native-pdf/pull/1054
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109446
