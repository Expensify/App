---
ruleId: CONSISTENCY-22
title: Prefer async/await over .then chains
---

## [CONSISTENCY-22] Prefer async/await over .then chains

### Reasoning

Per [STYLE.md](../../../../contributingGuides/STYLE.md#asynchronous-code) and [ASYNC.md](../../../../contributingGuides/philosophies/ASYNC.md), sequential async logic should use `async/await` rather than `.then()` callbacks. `await` reads top to bottom in the order the code runs, keeps intermediate values in ordinary `const` bindings instead of nested callback scopes, and lets one `try/catch` cover several steps. A `.then()` chain hides that order inside callbacks and makes it easy to drop a returned promise or forget a rejection path.

### Incorrect

```ts
function saveReceipt(file: File) {
    return uploadFile(file)
        .then((uploaded) => parseReceipt(uploaded.url))
        .then((parsed) => saveExpense(parsed));
}
```

```ts
async function loadPolicy(policyID: string) {
    const policy = await fetchPolicy(policyID);
    return fetchMembers(policy.id).then((members) => ({policy, members}));
}
```

### Correct

```ts
async function saveReceipt(file: File) {
    const uploaded = await uploadFile(file);
    const parsed = await parseReceipt(uploaded.url);
    return saveExpense(parsed);
}
```

```ts
async function loadPolicy(policyID: string) {
    const policy = await fetchPolicy(policyID);
    const members = await fetchMembers(policy.id);
    return {policy, members};
}
```

---

### Review Metadata

Flag ONLY when ALL of these are true:

- An added or changed line calls `.then(` on a promise
- The enclosing function is already `async`, or could be made `async` without changing what its callers receive (it already returns a promise, or returns nothing)
- Rewriting with `await` keeps the same behavior: the same steps run in the same order, and independent work still runs in parallel

When suggesting the fix, keep independent promises parallel. Wrap them in `Promise.all` or `Promise.allSettled` and `await` that, rather than awaiting each one in turn.

**DO NOT flag if:**

- The `.then()` is inside a callback that can't be `async` and doesn't need the result, such as a `useEffect` body (see [PERF-15](perf-15-cleanup-async-effects.md)) or a function that must return synchronously
- The code wraps a callback-based API in `new Promise(...)` or creates a deferred promise, which ASYNC.md allows
- The only promise method is a single `.catch()` that supplies a fallback for one operation (e.g. `await fetch(url).catch(() => fetchFallback(url))`), which ASYNC.md prefers over `try/catch`
- The `.then()` maps one item inside a `Promise.all`/`Promise.allSettled` array (e.g. `Promise.all([fetch(a).then((r) => r.arrayBuffer()), ...])`) and rewriting it would need a separate helper
- The line already existed and the PR only moves or reformats it
- The file is a test or story

**Search Patterns** (hints for reviewers):
- `\.then\(`
- `\.catch\(`
