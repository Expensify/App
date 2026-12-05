# `@rock-js/platform-apple-helpers` patches

### [@rock-js+platform-apple-helpers+0.13.4+001+xcode-27-devicehub.patch](@rock-js+platform-apple-helpers+0.13.4+001+xcode-27-devicehub.patch)

- Reason:

    ```
    In Xcode 27, Simulator.app is replaced by DeviceHub and is unavailable at
    the selected developer directory. This patch falls back to opening the
    simulator through the devices:// URL, allowing the app to launch on Xcode 27
    simulators.
    ```

- Upstream PR/issue: https://github.com/callstackincubator/rock/issues/729
- E/App issue: N/A — temporary compatibility patch; remove it once the upstream fix is available in the dependency.
- PR introducing patch: N/A — introduced on the current branch.

### [@rock-js+platform-apple-helpers+0.13.4+002+start-dev-server-during-build.patch](@rock-js+platform-apple-helpers+0.13.4+002+start-dev-server-during-build.patch)

- Reason:

    ```
    Initialize the requested dev server once the destination, scheme, and configuration are
    known, and request compilation for iOS. Skip the Hybrid iOS Xcode packager phase so only
    Rock starts the server.
    ```

- Upstream PR/issue: No upstream proposal yet; remove when Rock supports startup during native builds.
- E/App issue: https://github.com/Expensify/App/issues/109007
- PR introducing patch: https://github.com/Expensify/App/pull/109008
