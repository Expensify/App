# `react-native-onyx` patches

### [react-native-onyx+3.0.168+001+log-database-load.patch](react-native-onyx+3.0.168+001+log-database-load.patch)

- Reason:

    ```
    Logs the key count and how long Onyx.init takes to read the whole database (getAll) and hydrate the cache,
    to investigate slow app startup on large accounts. Temporary until the upstream Onyx change ships.
    ```

- Upstream PR/issue: TBD (upstream change in progress in react-native-onyx)
- E/App issue: None
- PR introducing patch: TBD
