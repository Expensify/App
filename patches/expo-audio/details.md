# `expo-audio` patches

### [expo-audio+58.0.9+001+web-set-audio-mode-partial.patch](expo-audio+58.0.9+001+web-set-audio-mode-partial.patch)

- Reason:

    ```
    The web declarations of `setAudioModeAsync` require a full `AudioMode`, while the native declaration takes
    `Partial<AudioMode>` and the web implementation is a no-op. Code written for native, which passes only the fields
    it sets, fails to type-check against the web typings. The patch makes the web declarations take `Partial<AudioMode>`
    like native.
    ```

- Upstream PR/issue: https://github.com/expo/expo/pull/55304
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/107739
