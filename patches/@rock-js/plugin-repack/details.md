# `@rock-js/plugin-repack` patches

### [@rock-js+plugin-repack+0.13.4+001+overlap-dev-server-startup.patch](@rock-js+plugin-repack+0.13.4+001+overlap-dev-server-startup.patch)

- Reason:

    ```
    Let Rock request compilation for the selected platform when starting or reusing Re.Pack,
    then wait for the server to listen only when the native app is ready to launch.
    ```

- Upstream PR/issue: No upstream proposal yet; remove when Rock supports startup during native builds.
- E/App issue: https://github.com/Expensify/App/issues/109007
- PR introducing patch: https://github.com/Expensify/App/pull/109008
