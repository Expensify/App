---
ruleId: PERF-25
title: Work on hot paths can't grow with account size
---

## [PERF-25] Work on hot paths can't grow with account size

### Reasoning

Some code runs far more often than the screen it belongs to suggests: the render of an always-mounted component, a `useOnyx` selector on a collection, a list row. On those paths, work that touches every workspace, member, rule, report or transaction is paid again on every render or every write to the collection. A test account has a handful of each, so the code looks free. An admin of hundreds of workspaces with thousands of members and rules pays seconds, and the app freezes.

The usual regression is a one-line call from a hot path into an existing helper that was written for a page opened once, such as a function that builds approval workflows, sorts members or scans report actions. The lines in the diff look cheap, and the cost is in the callee, so the reviewer has to read the callee. The other one is a new subscription that makes existing heavy work run more often.

Related rules cover narrower shapes: [PERF-23](perf-23-map-set-lookups-in-loops.md) for a linear lookup inside a loop in one function, [PERF-13](perf-13-hoist-iterator-calls.md) for loop-invariant calls, [PERF-19](perf-19-scalar-collection-selectors.md) and [PERF-11](perf-11-optimize-data-selection.md) for the size of what a selector returns, [PERF-22](perf-22-row-single-member-subscriptions.md) for what a row subscribes to, and [PERF-2](perf-2-early-return.md) for checks ordered after expensive work. When the whole problem is one of those, report that rule instead. Report PERF-25 when the cost comes from where the work runs, from a callee the diff wires in, or from a new trigger.

### Incorrect

```tsx
// BAD: the Workspaces tab indicator is always mounted. On every render it runs a function over every policy,
// and for each one that function rebuilds all approval workflows from the policy's members and rules.
// getApprovalWorkflowRulesForPolicy also scans every rule once per policy.
// Nothing in this diff looks heavy, the cost is in the functions it calls.
function usePolicyIndicatorChecks() {
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [allRules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const policyWithNonMemberApprover = Object.values(allPolicies ?? {}).find((policy) =>
        hasApprovalWorkflowWithNonMemberApprover({policy, rules: getApprovalWorkflowRulesForPolicy(allRules, policy?.id)}),
    );
    // ...
}
```

```tsx
// BAD: every LHN row scans all transactions to count its own. Rows × transactions on every render of the list.
function OptionRowLHN({reportID}: OptionRowLHNProps) {
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const transactionCount = Object.values(allTransactions ?? {}).filter((transaction) => transaction?.reportID === reportID).length;
    // ...
}
```

### Correct

```tsx
// GOOD: rules are grouped by policy once, so no policy scans every rule. The check runs in a module-scope selector
// that returns an ID, so it reruns only when policies or rules change, not on every render, even if the hook doesn't compile.
function selectPolicyIDWithNonMemberApprover(state: OnyxStateView) {
    const rulesByPolicyID = groupRulesByPolicyID(state[ONYXKEYS.COLLECTION.RULE]);
    return Object.values(state[ONYXKEYS.COLLECTION.POLICY] ?? {}).find((policy) =>
        hasApprovalWorkflowWithNonMemberApprover({policy, rules: getApprovalWorkflowRulesForPolicy(rulesByPolicyID?.[policy?.id ?? ''], policy?.id)}),
    )?.id;
}

function usePolicyIndicatorChecks() {
    const policyIDWithNonMemberApprover = useOnyxState(selectPolicyIDWithNonMemberApprover, {shouldUseLiveData: true});
    // ...
}

// And in the callee: the workflow builder indexes rules by submitter once, instead of scanning every rule for each step.
```

```tsx
// GOOD: the row reads its own report by key, which already carries the count, instead of scanning every transaction.
function OptionRowLHN({reportID}: OptionRowLHNProps) {
    const [transactionCount] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        selector: (report) => report?.transactionCount,
    });
    // ...
}
```

### Not a violation

```tsx
// A settings page that exists to show every workspace. Its cost grows with what it displays, and it only renders while it's open.
function WorkspacesListPage() {
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const workspaces = Object.values(policies ?? {}).filter(shouldShowPolicy).map(toWorkspaceItem);
    // ...
}
```

```tsx
// The tab bar is always mounted, but the selector does O(1) work per policy and returns a boolean.
const [hasAnyPolicyError] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
    selector: (policies) => Object.values(policies ?? {}).some((policy) => !!policy?.errors),
});
```

```tsx
// Runs once on tap, not on render.
const exportAllReports = () => {
    const reportIDs = Object.values(allReports ?? {}).filter(isExportable).map((report) => report.reportID);
    exportReports(reportIDs);
};
```

---

### Review Metadata

Flag only when conditions 0 to 3 all hold. Check condition 0 first: the accepted fixes never justify flagging a change that lowers cost.

#### 0. The diff adds the cost

The diff does one of these:

- adds a call, loop or selector to hot code (condition 1)
- changes a function so its per-call work grows
- adds a trigger: a new `useOnyx` on a whole collection without a selector, or a new value in the closure of an existing selector, in hot code that already does O(N × M) work (condition 2), so that work reruns on writes that didn't rerun it before. Moving work that already reran on those writes, for example from a render body into a selector, is not a new trigger.

When the diff leaves a cost unchanged or lowers it, don't flag, even if the remaining cost is large. This covers refactors that pass the same data a different way, reordering, and fixes that make existing heavy work cheaper or rarer. Compare against the removed lines and judge the net cost: a diff that adds O(N) setup, such as building an index, to remove O(N × M) work lowers the cost.

#### 1. The code runs on a hot path

Any of these, directly or through a function it calls:

- The render body of an **always-mounted** component or hook, or one of its `useMemo` callbacks. Always mounted means it renders no matter which tab or screen is focused: the tab bar or side navigation and their indicators (`src/components/Navigation/`, `src/libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/`), the LHN and its rows (`src/pages/inbox/sidebar/`, `src/components/LHNOptionsList/`), and global providers and context values. A tab or settings page is not always mounted, even when it stays mounted after its first visit. Neither is a child rendered inside an always-mounted component only while a section is expanded, a menu is open or an item is hovered. To decide, Grep for where the component or hook is used and follow usages up to 3 levels, stopping at the first one of these. If any usage reaches one, it counts, but only for the work that runs with that caller's arguments. Work behind a parameter or flag that only non-hot callers set is not on the hot path.
- A list row: a component returned by `renderItem`, a row component of a virtualized list, or any function called once per row (`isSelected`, `keyExtractor`, a per-row selector).
- A `useOnyx` selector on a collection key. It reruns on every write to any member of the collection, and on every change to any value it closes over.
- The `compute` of an `OnyxDerived` config, when it recomputes every member on each write. A config that uses `sourceValues` to process only the changed members is hot only for the work it does per changed member, or on the path where `sourceValues` is empty and it processes everything.
- A function the diff changes whose callers include one of the above. Grep `src/` for its name, ignoring imports, and follow plain-function callers up to 3 levels, stopping at the first hot one.

#### 2. The work per call grows with account size

Open the functions the hot code calls, including existing ones the diff only wires in. Follow a call only when it receives a collection, a whole record (a policy, a report), or one of a record's ID-keyed maps. Stop at the first unbounded loop on the worst-case path below, and cite that line.

Judge the worst case: an admin of many workspaces with approvals, connections and the relevant betas on. A guard limits the cost only when it is false by default: it checks an error, a specific badge, action type or report state. A dismissed flag doesn't limit the cost, because it is only set after the user dismisses something. Feature toggles (`are*Enabled`, approval mode, tax tracking, connections), role checks and betas count as passing, whether they are read per record or globally.

It grows with account size when:

- It iterates every member of an unbounded collection: workspaces, reports, report actions, transactions, violations, rules, personal details, members (`employeeList`), cards.
- **and** at least one of:
    - per member, it does work that is itself unbounded: scans another collection, iterates any ID-keyed map on the member, however small it usually is (a policy's `employeeList`, rules, tags, categories, taxes, distance rates or custom units, a report's actions), builds or converts a structure (workflows, option lists, sections), sorts, or formats with locale-aware APIs. This is O(N × M).
    - it runs once per list row, so the scan repeats per row. This is O(rows × N).
    - it runs in an always-mounted render body whose inputs include the whole collection, and the per-member work is more than O(1) property reads.

#### 3. Nothing already limits it

None of the accepted fixes below is already in place.

**Accepted fixes** (suggest the one that fits, in this order):

1. **Don't run it here.** Compute only when the result is shown: early return or skip when a menu, tooltip or section is hidden ([PERF-2](perf-2-early-return.md)), or move the work into the screen or handler that needs it.
2. **Read a narrower key.** A row or component that needs one member reads it by key, and uses a field the record already carries instead of recomputing it from another collection. When the result needs data from several keys (a member and the record it points to, or a value a derived key used to provide), read them in one `useOnyxState` selector from `@hooks/useOnyxState`. It subscribes only to the keys the selector reads, so reading member keys keeps it narrow. `state` can't be enumerated, so iterating a collection means reading the whole collection key, which reruns the selector on every write to any member, the same as a collection `useOnyx`. Pass `shouldUseLiveData: true` when the value must be the same on every screen, as a derived value was. Don't suggest a new or existing `ONYXKEYS.DERIVED` value as the fix: derived values are being replaced ([#107492](https://github.com/Expensify/App/issues/107492)), even though [ONYX-DATA-MANAGEMENT.md](../../../../contributingGuides/philosophies/ONYX-DATA-MANAGEMENT.md#onyx-derived-values) still recommends them.
3. **Make the per-member work cheaper.** Group or index the inner collection once, outside the loop, and pass each member only its slice, as in [PERF-23](perf-23-map-set-lookups-in-loops.md). When the cost is inside the callee, fix the callee: skip building structures the caller doesn't read, and index instead of scanning again.
4. **Move into a selector that returns a scalar.** It is enough only when the per-member work is cheap. Heavy per-member work in a selector still needs fix 1, 2 or 3. The selector must keep its identity between renders, or `useOnyx` reruns it over the whole collection on every render. Prefer a selector defined at module scope. A selector that closes over render values (for example, data from another key) is stable only when React Compiler compiles the file, so it isn't a fix in a file that uses manual `useMemo`/`useCallback` or has an `eslint-disable` for compiler rules. When the selector needs data from another key, suggest reading both keys in one module-scope `useOnyxState` selector instead of closing over a `useOnyx` value, including the session through `state[ONYXKEYS.SESSION]`. `useOnyxState` also reruns when its selector's identity changes, so a selector that needs a prop such as a `reportID` still closes over it and depends on React Compiler the same way.

React Compiler memoization alone is **not** a fix when an input is the whole collection: any write to any member invalidates it, and the full N × M work runs again.

Don't suggest a new hand-rolled module-level cache, such as a `WeakMap` or `Map` keyed by Onyx objects, as the fix. Existing ones are not a violation. When many components need the same per-member result, suggest `mapCollection` or `filterCollection` from `react-native-onyx` with a module-level function: every component shares one output, and the function runs only for the members that changed. For shared work that is not per member, suggest `shareResult`. The caller rules are in [PERF-11](perf-11-optimize-data-selection.md#shared-collection-helpers). A helper is a fix only when the per-member function does not loop over another collection. That loop still needs fix 3.

**DO NOT flag if:**

- The collection is bounded by a small constant: a `CONST` list, betas, the options of one picker, the participants of one chat.
- The data is the current user's own single-record keys: session, account, preferred locale, the user's own personal details entry.
- The code works on one member by ID (one report, one policy) and touches none of its unbounded children, or does so only outside list rows and always-mounted components.
- The code is on a page whose purpose is to display that collection (a workspace list, a members page, Search results), and the cost grows only with what it shows. Nested lookups there are still [PERF-23](perf-23-map-set-lookups-in-loops.md).
- The code runs in an event handler, an action, an API response handler, or an effect that runs once on mount or on navigation.
- The callee's cost cannot be traced (dynamic dispatch, a third-party library). Don't guess from the name.

**Comment on** the line in the diff that adds the cost: the new call, loop, selector or subscription, or the changed line in the callee. Name the function and line where the unbounded iteration happens, the collection it grows with, and the hot path it runs on (the always-mounted component, the row, or the selector). When the hot caller is not in the diff, name its file and line.

**Search Patterns** (hints for reviewers):
- added `useOnyx\(ONYXKEYS\.COLLECTION\.[A-Z_]+` lines in `src/hooks/` or in the always-mounted folders listed in condition 1
- added `selector:` lines on a collection key whose body calls an imported function
- `compute` in `src/libs/actions/OnyxDerived/configs/` that gains a new call
