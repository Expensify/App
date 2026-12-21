# `@react-native-google-signin/google-signin` patches

### [@react-native-google-signin+google-signin+17.0.0+001+web-sign-in-response-types.patch](@react-native-google-signin+google-signin+17.0.0+001+web-sign-in-response-types.patch)

- Reason:

    ```
    The package entry re-exports the types `SignInResponse`, `SignInSuccessResponse` and `SignInSilentlyResponse` from
    `./signIn/GoogleSignin`, but the web declarations (`GoogleSignin.web.d.ts`) don't export them and still declare
    `signIn`, `addScopes` and `signInSilently` with the return types of the previous major version. A program that
    resolves `.web` files gets unresolved types for the three exports, and `skipLibCheck` hides the error. The patch
    adds the three types to the web declarations and gives the functions the same return types as the native
    declarations. On web `signIn` and `signInSilently` throw and `addScopes` returns `null`, so nothing changes at runtime.
    ```

- Upstream PR/issue: https://github.com/react-native-google-signin/google-signin/pull/1532
- E/App issue: https://github.com/Expensify/App/issues/99287
- PR introducing patch: https://github.com/Expensify/App/pull/107739
