# `@rock-js/platform-android` patches

### [@rock-js+platform-android+0.13.4+001+start-dev-server-during-build.patch](@rock-js+platform-android+0.13.4+001+start-dev-server-during-build.patch)

- Reason:

    ```
    Initialize the requested dev server after selecting a connected device or booting an
    emulator, and request compilation for Android so that it can overlap the Gradle build.
    ```

- Upstream issue: https://github.com/callstackincubator/rock/issues/750
- Upstream PR: https://github.com/callstackincubator/rock/pull/751
- PR introducing patch: https://github.com/Expensify/App/pull/109008
