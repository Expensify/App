---
ruleId: PERF-11
title: Optimize data selection and handling
---

## [PERF-11] Optimize data selection and handling

### Reasoning

`useOnyx` supports an optional `selector` to narrow data before it reaches the component. Onyx notifies subscribers per key: a write to a collection member notifies that member's subscribers and the collection's subscribers, and unchanged members keep their references. Selectors control both **what** data the component receives and **how** Onyx detects changes:

- **With a selector**: Onyx runs `deepEqual` on the selector output to decide whether to re-render. This guards against unnecessary re-renders when unrelated data changes, but the comparison cost scales with the size of the output.
- **Without a selector**: Onyx compares by reference only, which is free. However, the component re-renders on **every** write to the key, even when the new value has the same contents. For a collection key, that means every write to any member.

This means selectors are a double-edged sword. A well-written selector that returns a primitive or a small object is highly effective — it skips re-renders when unrelated data changes, and `deepEqual` on a small value is trivial. But a poorly-written selector that returns a large object, a full collection, or a non-plain type like `Set`/`Map` makes things worse — it forces an expensive `deepEqual` on every Onyx update with no re-render savings.

**Prefer a member key:** when the component needs one or a few members of a collection and knows their IDs, subscribe to `${ONYXKEYS.COLLECTION.X}${id}` instead of the collection. It needs no selector and wakes only for that member. In list rows this is required, see [PERF-22](perf-22-row-single-member-subscriptions.md).

**When to use a selector:**
- To pick a few fields from a single Onyx key (reduces re-renders from unrelated field changes)
- To compute a final scalar (boolean, number, string) from a larger dataset
- To filter or map a whole collection when the component needs the whole result, through `filterCollection` or `mapCollection` from `react-native-onyx`. To share any other computation over Onyx values, use `shareResult`. See [Shared collection helpers](#shared-collection-helpers)

**When NOT to use a selector:**
- To transform or reshape data without reducing its size — subscribe without a selector and transform inline instead
- To extract a large sub-property (e.g., `(data) => data?.reports`) — just access it directly after the hook
- To filter/map entire collections by hand — the output is still large, `deepEqual` still expensive, and every component repeats the work on every write
- To return `Set` or `Map` — `deepEqual` is extremely slow on these types

For the specific case where a collection selector returns an object graph but the consumer only reads scalars from it, see [PERF-19](perf-19-scalar-collection-selectors.md) — it applies when the reduction is provable from the call site.

#### Shared collection helpers

`react-native-onyx` exports three plain functions that share selector work between components. Call them inside a `useOnyx` or `useOnyxState` selector, or outside React.

- `filterCollection(collection, predicate, ...params)` returns the members that pass `predicate(member, memberKey, ...params)` as a frozen array, in collection order.
- `mapCollection(collection, mapper, ...params)` returns one result per member as a frozen object keyed by member key. A member mapped to `undefined` is left out.
- `shareResult(fn, ...args)` calls `fn(...args)` once per set of arguments and returns that result to every caller. Use it for work that is not per member.

Every caller with the same collection snapshot, function and params gets the same output. After a write, the predicate or mapper runs only for the members that changed, and an output with the same entries keeps its reference, so the `deepEqual` in `useOnyx` ends at the reference check.

Rules for callers:

- Define the predicate, mapper or function at module level. The cache is keyed by the function, so an inline arrow function shares nothing.
- Keep it pure. A value it reads besides its arguments is not part of the cache key.
- Pass a value that many callers share, such as the current user's email, as a param. Each function keeps results for 8 sets of params, so do not pass a value that differs per row.
- The output is frozen and shared. Do not mutate it.

A helper does not replace a scalar. When the component needs only a count or a boolean, return that ([PERF-19](perf-19-scalar-collection-selectors.md)).

### Incorrect

```tsx
// BAD: No selector — component re-renders when any user field changes, even unused ones
function UserProfile({userId}) {
    const [user] = useOnyx(`${ONYXKEYS.USER}${userId}`);
    return <Text>{user?.name}</Text>;
}

// BAD: Selector maps an entire collection — deepEqual must compare every item
const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
    selector: (policies) =>
        Object.fromEntries(
            Object.entries(policies ?? {}).map(([key, policy]) => [
                key,
                {id: policy?.id, name: policy?.name, type: policy?.type},
            ]),
        ),
});

// BAD: Selector extracts a large sub-property without narrowing
const [reportAttributes] = useOnyx(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES, {
    selector: (data) => data?.reports,
});

// BAD: Selector filters/maps a collection into an array — deepEqual on every item
const [archivedReportIdsArray] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
    selector: (data): string[] =>
        Object.entries(data ?? {})
            .filter(([, value]) => value?.isArchived)
            .map(([key]) => key),
});

// BAD: Selector returns a Set — deepEqual is extremely slow on Sets
const [archivedReportIds] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
    selector: (data): Set<string> => {
        const ids = new Set<string>();
        Object.entries(data ?? {}).forEach(([key, value]) => {
            if (value?.isArchived) {
                ids.add(key);
            }
        });
        return ids;
    },
});

// BAD: Selector returns an array when the component only needs a boolean
const [reportSummaries] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
    selector: (reports) =>
        Object.values(reports ?? {}).filter((r) => r?.total === 0),
});
const hasEmptyReports = reportSummaries.length > 0;

// BAD: Inline predicate — the helper caches per function, so nothing is shared and the predicate runs for every member on every render
const [archivedReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
    selector: (data) => filterCollection(data, (value) => !!value?.isArchived),
});
```

### Correct

```tsx
// GOOD: Selector picks only the fields the component needs from a single item
function UserProfile({userId}) {
    const [user] = useOnyx(`${ONYXKEYS.USER}${userId}`, {
        selector: (user) => ({
            name: user?.name,
            avatar: user?.avatar,
        }),
    });
    return <Text>{user?.name}</Text>;
}

// GOOD: The member is known, so read it by key instead of selecting it from the collection
const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);

// GOOD: The component needs every policy. No selector: the reference check is free, transform inline
const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
const mappedPolicies = Object.fromEntries(
    Object.entries(policies ?? {}).map(([key, policy]) => [
        key,
        {id: policy?.id, name: policy?.name, type: policy?.type},
    ]),
);

// GOOD: No selector — access the property directly
const [reportAttributes] = useOnyx(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
const reports = reportAttributes?.reports;

// GOOD: No selector — filter and compute Set inline
const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
const archivedReportIds = new Set(
    Object.entries(reportNameValuePairs ?? {})
        .filter(([, value]) => value?.isArchived)
        .map(([key]) => key),
);

// GOOD: Selector computes the final boolean directly
const [hasEmptyReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
    selector: (reports) =>
        Object.values(reports ?? {}).some((r) => r?.total === 0),
});

// GOOD: The component needs every paid policy. The predicate and the selector are defined at module level,
// so every component shares one array and the predicate runs only for the policies that changed
function isPaidPolicy(policy: Policy, policyKey: string, currentUserEmail: string | undefined): boolean {
    return isPaidGroupPolicy(policy) && isPolicyMember(policy, currentUserEmail);
}
const paidPoliciesSelector = (state: OnyxState) => filterCollection(state[ONYXKEYS.COLLECTION.POLICY], isPaidPolicy, state[ONYXKEYS.SESSION]?.email);

const paidPolicies = useOnyxState(paidPoliciesSelector);
```

---

### Review Metadata

Flag ONLY when ANY of these are true:

- A component uses `useOnyx` and either:
  - Subscribes to a broad data structure without selecting specific fields, causing re-renders when unrelated fields change
  - Uses a `selector` whose output is still large or complex (e.g., full collection, large mapped/transformed result, `Set`, `Map`), or returns an intermediate data structure that is further reduced by the component
- A selector on a collection references other large external datasets (e.g., another Onyx collection passed via closure) and iterates over them on every change to the subscribed collection, compounding the computation cost on unrelated updates
- `filterCollection`, `mapCollection` or `shareResult` is called with a function created inside a component, hook or selector body (an inline arrow function or a closure over render values). Suggest a module-level function that takes those values as params
- A new module-level cache keyed by Onyx values (`WeakMap`, `Map`, or a "last input" variable) is added to share selector work. Suggest the helper that fits
- A component uses a `useOnyxState` selector that returns whole Onyx values (a report, a policy, or an object or array holding them) and uses only some of their fields. The rules above apply to `useOnyxState` selectors the same way. Choosing between the two hooks is [ONYX-2](onyx-2-use-onyx-vs-use-onyx-state.md)

**DO NOT flag if:**

- The selector returns a primitive value (`boolean`, `string`, `number`, `undefined`)
- The selector returns a small object with only a few fields picked from a single item (not a collection)
- The selector meaningfully reduces a large dataset to a small result (e.g., a primitive or a few items) by iterating over the subscribed collection itself — the `deepEqual` cost on a small result is negligible
- The `useOnyx` call is on a single-item key (not a collection), and the selector picks specific fields
- The data structure is static or the function requires the entire object for valid operations
- The selector returns the result of `filterCollection`, `mapCollection` or `shareResult` called with a module-level function, and the component uses the whole result
- The code is a list row subscribing to a whole collection (`ONYXKEYS.COLLECTION.*`) or a derived map with an entry per record. Report [PERF-22](perf-22-row-single-member-subscriptions.md) instead. A row reading any other broad key, such as `BANK_ACCOUNT_LIST`, is still in scope here

**Search Patterns** (hints for reviewers):
- `useOnyx`
- `useOnyxState\(`
- `selector`
- `useOnyx.*selector`
- `selector.*=>`
- `new Set\(`
- `new Map\(`
- `Object\.fromEntries`
- `Object\.entries.*\.map`
- `Object\.values.*\.filter`
- `filterCollection\(`
- `mapCollection\(`
- `shareResult\(`
- `new WeakMap`
