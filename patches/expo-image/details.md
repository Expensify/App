# `expo-image` patches

### [expo-image+58.0.15+001+downscale-off-main-thread.patch](expo-image+58.0.15+001+downscale-off-main-thread.patch)

- Reason:

    ```
    On iOS, `ImageView` resizes every loaded image to the view's size on the main thread, and that first draw is
    where a camera photo gets decoded, so a receipt photo stalls the app for 18 to 54 ms per image. The patch resizes
    static images on a background queue and shows the result only if the view hasn't started another load since.
    ```

- Upstream PR/issue: https://github.com/expo/expo/pull/53133 (merged, ships with SDK 59). 58.x doesn't have the load tracking that PR builds on, so the patch adds a `loadID` counter for it.
- E/App issue: https://github.com/Expensify/App/issues/109246
- PR introducing patch: https://github.com/Expensify/App/pull/109244
