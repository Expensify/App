# `@rock-js/plugin-repack` patches

### [@rock-js+plugin-repack+0.13.4+001+overlap-dev-server-startup.patch](@rock-js+plugin-repack+0.13.4+001+overlap-dev-server-startup.patch)

- Reason:

    ```
    Let Rock request compilation for the selected platform when starting or reusing Re.Pack,
    then wait for the server to listen only when the native app is ready to launch.
    ```

- Upstream issue: https://github.com/callstackincubator/rock/issues/750
- Upstream PR: https://github.com/callstackincubator/rock/pull/751
- PR introducing patch: https://github.com/Expensify/App/pull/109008
