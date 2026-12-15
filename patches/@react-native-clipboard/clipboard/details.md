# `@react-native-clipboard/clipboard` patches

### [@react-native-clipboard+clipboard+1.17.0+001+html-and-plain-text.patch](@react-native-clipboard+clipboard+1.17.0+001+html-and-plain-text.patch)

- Reason: `setString` replaces the clipboard with one plain representation. Copy message needs one item that carries HTML and readable plain text together. A failed rich write falls back to plain text inside the same native call, so a later JavaScript write cannot replace a newer copy. Android advertises both `text/html` and `text/plain` because `ClipData.newHtmlText` advertises only HTML.
- Upstream PR/issue: none. The installed 1.17.0 package has no HTML writer.
- E/App issue: https://github.com/Expensify/App/issues/104772
- PR introducing patch: follow-up to https://github.com/Expensify/App/pull/106742
- Removal: drop this patch once the installed clipboard package can write both representations in one call and fall back without a second write.
