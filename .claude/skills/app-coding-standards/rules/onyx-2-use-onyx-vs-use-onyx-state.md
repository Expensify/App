---
ruleId: ONYX-2
title: useOnyx for single-key reads, useOnyxState for results derived from multiple keys
---

## [ONYX-2] useOnyx for single-key reads, useOnyxState for results derived from multiple keys

### Reasoning

`useOnyx` subscribes to one key. `useOnyxState` runs one selector over the store, subscribes to the keys it read through `state`, and re-renders only when the output changes. So a single-key read (A) belongs on `useOnyx`, several `useOnyx` calls reduced to one derived value (B) belong in one `useOnyxState`, and a `useOnyxState` selector must not read Onyx outside `state` (C). See [Choosing between `useOnyx` and `useOnyxState`](../../../../contributingGuides/philosophies/ONYX-DATA-MANAGEMENT.md#choosing-between-useonyx-and-useonyxstate).

### Incorrect

```tsx
// BAD (A): the selector reads one key. useOnyx with a selector does the same.
const policyName = useOnyxState((state) => state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.name);
```

```tsx
import {isPolicyAdmin} from '@libs/ReportUtils';

// BAD (B): two whole records subscribed only to compute one boolean.
const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
const isReportPolicyAdmin = isPolicyAdmin(policy);

return <AdminBadge isVisible={isReportPolicyAdmin} />;
```

```tsx
// BAD (C): the helper reads the policy from a module-level Onyx connection, so the
// selector never subscribes to it and the result goes stale when the policy changes.
// isAllowedToComment from @libs/ReportUtils reads allPolicies.
const canComment = useOnyxState((state) => isAllowedToComment(state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]));
```

### Correct

```tsx
// GOOD (A): single key, single useOnyx.
const [policyName] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => policy?.name});
```

```tsx
import {isPolicyAdmin} from '@libs/ReportUtils';

// GOOD (B): one selector reads both keys and re-renders only when the boolean flips.
const isReportPolicyAdmin = useOnyxState((state) => {
    const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    return isPolicyAdmin(state[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`]);
});
```

### Not a violation

```tsx
// The report itself is rendered, so it has to stay on useOnyx.
const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);

return <ReportHeader report={report} policy={policy} />;
```

```tsx
// Two independent values that are never combined, so there is nothing to derive.
const [reportName] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: (report) => report?.reportName});
const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: (session) => session?.accountID});
```

---

### Review Metadata

**Derived value:** a value the component computes from what the `useOnyx` calls returned, such as a boolean, an ID, a flat object of primitives, or a sorted or filtered list.

**Flag A when ALL of these are true:**

- The diff adds or changes a `useOnyxState` call.
- Every code path of its selector reads the same single key from `state`. A collection root (`state[ONYXKEYS.COLLECTION.X]`) counts as one key. `state[a] ?? state[b]` is two keys.
- If the selector is imported, read its definition. Count reads made inside helpers the selector passes `state` to.

**Flag B when ALL of these are true:**

- The diff adds or changes at least one of two or more `useOnyx` calls in the same component or hook.
- The values those calls return reach the rest of the component only through one derived value, however much each call's own `selector` already narrows its output. Follow each value, and every object or array built from it, through intermediate calls, aliases and destructuring. Do not flag if a value a `useOnyx` call returned, or an object or array that holds it, reaches JSX, a prop, `useState`, a context value, a ref, a hook argument, an event handler, or the return value of the hook. The derived value itself may go anywhere.
- The selector may close over props, state, `translate` or any other render value, so needing them is no reason to skip.
- None of the calls' loading status (the second tuple element, `isLoadingOnyxValue`) is used. `useOnyxState` has none.

**Flag C when ALL of these are true:**

- The diff adds or changes a `useOnyxState` call.
- Its selector calls a helper that reads Onyx other than through `state`: a module-level variable filled by `Onyx.connectWithoutView` or `Onyx.connect` (`allPolicies`, `allReports`, `deprecatedReportsTransactions`), or `Onyx.get`. Open the helper and the helpers it calls to check.

Increase confidence (not required):

- B: one key is built from a field of another `useOnyx` value, such as `report?.policyID` or `transaction?.reportID`.
- B: the collection is a hot one (`report_`, `transactions_`, `policy_`, `reportActions_`).

**DO NOT flag if:**

- A: the call passes `shouldUseLiveData: true`. `useOnyx` has no per-call way to read live data inside Search.

**Related:** [PERF-11](perf-11-optimize-data-selection.md) covers what a selector returns, for `useOnyxState` too, and [PERF-19](perf-19-scalar-collection-selectors.md) covers scalar selectors on a collection. When a `useOnyx` selector would need a second key to reduce its output, that is case B here. [PERF-22](perf-22-row-single-member-subscriptions.md) and [PERF-3](perf-3-onyx-list-item-provider.md) also apply to `useOnyxState` in list rows, and [PERF-25](perf-25-hot-path-account-size.md) covers selectors that scan a whole collection on a hot path.

**Search Patterns** (hints for reviewers):
- `useOnyxState\(`
- `state\[ONYXKEYS\.`
- `state\[\`\$\{ONYXKEYS\.COLLECTION\.`
- `useOnyx\(\`\$\{ONYXKEYS\.COLLECTION\.[A-Z_]+\}\$\{[a-z][A-Za-z]*\?\.`
