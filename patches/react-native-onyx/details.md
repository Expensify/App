# `react-native-onyx` patches

### [react-native-onyx+3.0.159+001+collection-changes.patch](react-native-onyx+3.0.159+001+collection-changes.patch)

- Reason: Scoped rule fetches need to observe rule changes without scanning the whole cached collection after each update.
- Upstream PR/issue: Not submitted upstream yet.
- E/App issue: https://github.com/Expensify/Expensify/issues/708540
- PR introducing patch: https://github.com/Expensify/App/pull/108240
