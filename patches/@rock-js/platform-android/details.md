# `@rock-js/platform-android` patches

### [@rock-js+platform-android+0.13.4+001+start-dev-server-during-build.patch](@rock-js+platform-android+0.13.4+001+start-dev-server-during-build.patch)

- Reason:

    ```
    Initialize the requested dev server after selecting a connected device or booting an
    emulator, and request compilation for Android so that it can overlap the Gradle build.
    ```

- Upstream PR/issue: No upstream proposal yet; remove when Rock supports startup during native builds.
- E/App issue: https://github.com/Expensify/App/issues/109007
- PR introducing patch: https://github.com/Expensify/App/pull/109008
