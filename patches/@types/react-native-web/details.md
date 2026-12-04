# `@types/react-native-web` patches

### [@types+react-native-web+0.19.3+001+align-0.21-api.patch](@types+react-native-web+0.19.3+001+align-0.21-api.patch)

- Reason:

  ```
  React Native Web 0.21.4 ships no TypeScript declarations. The latest DefinitelyTyped release is 0.19.3.
  This patch declares the asset registry and input accessory view exports and types the React 19 render
  and unmount APIs to match the web runtime.
  ```

- Upstream PR/issue: https://github.com/necolas/react-native-web/pull/2913 adds built-in declarations for 0.22.
- E/App issue: https://github.com/Expensify/App/issues/99291
- PR introducing patch: this PR.
