# Onyx Data Management
This is how the application manages all the data stored in Onyx.

#### Related Philosophies
- [Data Flow Philosophy](/contributingGuides/philosophies/DATA-FLOW.md)
- [Data Binding Philosophy](/contributingGuides/philosophies/DATA-BINDING.md)

#### Terminology
- **Actions** - The files stored in `/src/libs/actions`
- **Derived Values** - Special Onyx keys containing values computed from other Onyx values
- **Collections** - Multiple related data objects stored as individual keys with IDs

## Rules
### - Actions MUST be the only means to write or read data from the server
### - Actions SHOULD use `Onyx.merge()` rather than `Onyx.set()`
This improves performance and lessens the chance that one action will overwrite the changes made by another action.

### - UI Components MUST NOT call Onyx methods directly and should call an action instead
The only exception is a one-shot `Onyx.get()` or `Onyx.multiGet()` in an event handler of a component, page or hook, under the reading rules below.
### - Data SHOULD be optimistically stored on disk whenever possible without waiting for a server response
Example of creating a new optimistic comment:
1. User adds a comment
2. Comment is shown immediately in the UI with optimistic data
3. Comment is created in the server
4. Server responds
5. UI updates with data from the server

### - Collections SHOULD be stored as individual keys when components bind directly to them
Store collections as individual keys+ID (e.g., `report_1234`, `report_4567`) when a component will bind directly to one of those keys. For example: reports are stored as individual keys because `OptionRow.js` binds to the individual report keys for each link. However, report actions are stored as an array of objects because nothing binds directly to a single report action.

### - Onyx keys MUST be defined using constants in `ONYXKEYS`
Each Onyx key represents either a collection of items or a specific entry in storage. For example, since all reports are stored as individual keys like `report_1234`, if code needs to know about all the reports (e.g., display a list of them in the nav menu), then it MUST subscribe to the key `ONYXKEYS.COLLECTION.REPORT`.

### - Storage eviction MUST be configured for non-critical data
Different platforms come with varying storage capacities and Onyx has a way to gracefully fail when those storage limits are encountered.

**To flag a key as safe for removal:**
- Add the key to the `evictableKeys` option in `Onyx.init(options)`
- A least recently accessed key will only be deleted when an Onyx operation retries after failing.

## Reading Onyx data: `useOnyx`, `useOnyxState`, `Onyx.connectWithoutView`, `Onyx.get()` and `Onyx.multiGet()`
There are five ways to read Onyx data, and `Onyx.connect` is deprecated:
1. **`useOnyx`** (from `@hooks/useOnyx`) — the default for anything a React component renders.
2. **`useOnyxState`** (from `@hooks/useOnyxState`) — for a value a React component renders that is derived from multiple keys. See [Choosing between `useOnyx` and `useOnyxState`](#choosing-between-useonyx-and-useonyxstate).
3. **`Onyx.connectWithoutView`** — an imperative subscription for non-render logic, used only when `useOnyx` genuinely does not fit.
4. **`Onyx.get()`**: an asynchronous, one-shot read of the cache that never subscribes, for event handlers in components, pages and hooks, and for migrations.
5. **`Onyx.multiGet()`**: takes an array of keys and resolves each one the way `Onyx.get()` does, in the order given. Every `Onyx.get()` rule below applies to it and to each key it reads.

### - Prefer a pure function over reading Onyx at all
A pure function does not read Onyx itself. It receives the data it needs as parameters, and its caller does the reading (with `useOnyx`, `Onyx.connectWithoutView` or, in an event handler, `Onyx.get()`) and passes it in. Before adding either subscription, check whether the code can be a pure function instead: it needs no connection, is trivial to test, and cannot cause extra rerenders. Prefer this even when it means passing more arguments. This takes precedence over everything below.

### - Components MUST read Onyx with `useOnyx` or `useOnyxState`, never `Onyx.connectWithoutView`
Any value used during render belongs in `useOnyx`, or in `useOnyxState` when it is derived from multiple keys, so the UI updates when the value changes.

### - `Onyx.connectWithoutView` is ONLY for data that is never used during render
It is appropriate for module-level state in actions/libraries that is read by non-React logic (e.g. network layer, pusher subscriptions, test files, etc.), where `useOnyx` is not possible. 

### - Existing `Onyx.connectWithoutView` usage is NOT a template to copy
Do not add a new `Onyx.connectWithoutView` just because nearby code uses it. Justify each new use on its own against the rule above; when in doubt, use `useOnyx`.

### - Every new `Onyx.connectWithoutView` MUST have a comment explaining why it is needed
Add an inline comment at each new `Onyx.connectWithoutView` call stating why the data cannot come from a pure function or `useOnyx`, so reviewers and future readers can see the choice was deliberate.

### - Using `Onyx.connectWithoutView` in a component for performance REQUIRES @frontend-performance approval
In rare cases a component that subscribes to multiple large collections through `useOnyx` suffers a significant performance regression. Reaching for `Onyx.connectWithoutView` to avoid that is an explicit exception, not a self-serve option: it MUST be approved by the `@frontend-performance` team on Slack, and the PR description MUST link to that discussion.

### - `Onyx.get()` is ONLY for event handlers in components, pages and hooks, and for migrations
It reads the cache once and never subscribes, so the value it returns MUST NOT reach rendered output, directly or through state, a ref or a module variable. Use it in event handlers and `useCallback` bodies under `src/components`, `src/pages` and `src/hooks`. Never call it during render, at module scope, or in code an effect runs.

A migration in `src/libs/migrations` runs once after `Onyx.init()` and before the app subscribes to anything, so it reads with `Onyx.get()` too.

### - `Onyx.get()` MUST NOT read the Search snapshot keys
`@hooks/useOnyx` redirects the keys in `CONST.SEARCH.SNAPSHOT_ONYX_KEYS` to a Search snapshot inside a `SearchScopeProvider`. `Onyx.get()` always reads the global key. These keys stay on `useOnyx`, and an `Onyx.multiGet()` key list must not contain any of them. Write that list as an array literal of static keys, or as a `const` bound to one. Declare that `const` once in the same file, do not export it, and pass it only to `Onyx.multiGet()`, so lint can check each element.

Read live data only when the read replaces a subscription that never went through the `useOnyx` redirection, such as a module-level `Onyx.connect()` used only from handlers. In that case, disable `rulesdir/no-onyx-get-snapshot-key` on that line with a reason after `--`. For `Onyx.multiGet()`, disable it on the line of the call, which covers every key in the list. For example: `// eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a module-level Onyx.connect used only by handlers, never read a snapshot`. Disable one line at a time, always with a reason. Reviewers judge the reason. A read of the Concierge chat always needs the live report, in any Search scope. `Onyx.get()` may read `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}` without a disable when `conciergeReportID` is a same-file `const` bound to a read of `ONYXKEYS.CONCIERGE_REPORT_ID`.

### - `useOnyxState` MUST be imported from `@hooks/useOnyxState`
`@hooks/useOnyxState` wraps the Onyx hook the same way `@hooks/useOnyx` wraps `useOnyx`. Inside a `SearchScopeProvider`, a selector that reads a key in `CONST.SEARCH.SNAPSHOT_ONYX_KEYS` gets the value from the current Search snapshot, and the hook subscribes to that snapshot instead of the live key. Every other key is read live. The Onyx hook always reads live keys, so importing it directly makes a component show live data on Search. Lint bans that import. A value that must be the same on every screen, such as one that replaces an Onyx derived value, passes `shouldUseLiveData: true` to read every key live inside Search too.

A selector whose work many components repeat SHOULD share it through `filterCollection`, `mapCollection` or `shareResult` from `react-native-onyx`, not through its own module-level cache. `filterCollection` and `mapCollection` run a function per member of a collection and rerun it only for the members that changed. `shareResult` shares any other computation over Onyx values. All three cache by the value they are given, so a selector that runs with snapshot data in one component and live data in another keeps both results. The function passed to a helper MUST be pure and defined at module level, because the cache is keyed by the function. Values it needs besides the member, such as the current user's email, are passed as params.

A selector that still keeps its own module-level cache MUST key it by the value it read, for example a `WeakMap` from the collection to the result. A cache that holds only the last input is evicted on every switch between snapshot and live data.

### - Reads MUST come before a merge, mergeCollection, setCollection, update or clear in the same tick, or after it is awaited
`Onyx.get()` reads the cache when it is called. `Onyx.set()` and `Onyx.multiSet()` update the cache before they return, but `Onyx.merge()`, `Onyx.mergeCollection()`, `Onyx.setCollection()`, `Onyx.clear()` and every `Onyx.update()` operation, including SET, land after at least one microtask. A read queued behind one of those returns the old value. A derived key (`ONYXKEYS.DERIVED.*`) lags its sources, so read it only before writing them.

### - A subscription that triggers work MUST stay on `useOnyx`
If the value re-runs an effect, directly or through a callback in a dependency array, a one-shot read stops that effect from re-running.

### - Reapply the `selector` and never mutate the result
`Onyx.get()` returns the stored value without the `selector` projection that `useOnyx` applies. A read returns the cached object itself, for a single key and for every member of a collection, so writing to it changes the cache without telling subscribers. Calling `Onyx.set()` with the mutated object does not fix this. `set` compares it with the cached object, which is the same object, so it can skip the write and the notification. Build a new object instead.

`rulesdir/no-unsafe-onyx-read` enforces where a read may run, that it sits inside a component or hook in those directories, and that `Onyx.get` and `Onyx.multiGet` are called directly. It cannot be disabled inline in any linted file outside `tests/`. `rulesdir/no-onyx-get-snapshot-key` enforces which keys `Onyx.get()` may read. It can be disabled only with a reason after `--`. Reviewers check the rest with [ONYX-1](../../.claude/skills/app-coding-standards/rules/onyx-1-no-render-reachable-onyx-read.md), which has examples.

## Choosing between `useOnyx` and `useOnyxState`
Use `useOnyx` (from `@hooks/useOnyx`) to read a single key. Use `useOnyxState` (from `@hooks/useOnyxState`) when a component needs a result derived from multiple keys. Reviewers check this with [ONYX-2](../../.claude/skills/app-coding-standards/rules/onyx-2-use-onyx-vs-use-onyx-state.md).

`useOnyxState` runs one selector over a read-only view of the store, records which keys it read, and re-renders only when the output changes. An output the selector returns exactly as it read it from `state`, such as a record or a collection, is compared by reference only. An object the selector builds is compared by reference first and then with deep equality. Pass `selectorEquality` to compare it another way. Reading `report_1` subscribes to that member only, while reading the `report_` root subscribes to every member.

Inside a `SearchScopeProvider`, the selector depends on the whole Search snapshot and re-runs on every write to it, whichever member it read. See [`useOnyxState` MUST be imported from `@hooks/useOnyxState`](#--useonyxstate-must-be-imported-from-hooksuseonyxstate) for snapshot reads and `shouldUseLiveData`.

### - Single-key reads MUST use `useOnyx`
A selector over one key is what `useOnyx` already does, and its `selector` option narrows the value the same way. `useOnyxState` adds a dependency recorder and a store proxy for no gain. The exception is a read that passes `shouldUseLiveData: true` to stay live inside Search, since `useOnyx` has no per-call equivalent.

```typescript
const [policyName] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => policy?.name});
```

### - Results derived from multiple keys SHOULD use `useOnyxState`
Reading each key with its own `useOnyx` and combining them during render re-renders the component when any field of any of those records changes, even if the derived value does not. One `useOnyxState` selector reads all of them and re-renders only when the result changes.

```typescript
import {isPolicyAdmin} from '@libs/ReportUtils';

// BAD: re-renders on every change to the report or the policy, even though only one boolean is used.
const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
const isReportPolicyAdmin = isPolicyAdmin(policy);

// GOOD: one listener on the report and its policy, re-renders only when the boolean flips.
const isReportPolicyAdmin = useOnyxState((state) => {
    const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    return isPolicyAdmin(state[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`]);
});
```

### - Every Onyx value a selector uses MUST come from `state`
`useOnyxState` subscribes only to the keys read through `state`. A helper that reads Onyx on its own, through a module-level `Onyx.connectWithoutView` variable such as `allPolicies`, is invisible to it, so the result stays cached after that data changes. Pass the values in from `state`, or use a helper that takes them as parameters.

### - `useOnyxState` selectors SHOULD return derived values and read member keys
Return the value the component needs, not the records it was computed from: a boolean, an ID, a flat object of primitives, or a sorted or filtered list. Returning whole records re-renders the component whenever any field of them changes, the same as subscribing to them with `useOnyx`. Read the records the component renders with `useOnyx`, and keep `useOnyxState` for the value that decides which ones.

Build member keys from IDs you already have instead of reading a collection root and filtering it. Reading `state[ONYXKEYS.COLLECTION.TRANSACTION]` subscribes to every transaction and re-runs the scan on every transaction write, in every mounted instance.

## Onyx Derived Values

Derived values are special Onyx keys (`ONYXKEYS.DERIVED.*`) whose values are computed from other Onyx keys and stored like any other Onyx value. They are being replaced by `useOnyxState` ([#107492](https://github.com/Expensify/App/issues/107492)).

### - New derived values SHOULD NOT be added
In a component, a value built from several keys belongs in a `useOnyxState` selector. See [Choosing between `useOnyx` and `useOnyxState`](#choosing-between-useonyx-and-useonyxstate). When the value must be the same on every screen, as a derived value is, pass `shouldUseLiveData: true`. Don't extend an existing derived value to serve a new caller either.

Two cases don't fit `useOnyxState`: a value needed outside React, where the hook can't run, and an expensive computation used by many mounted components, since `useOnyxState` runs its selector once per mounted component while a derived value is computed once. Raise those in [#107492](https://github.com/Expensify/App/issues/107492) before adding a derived value.

The rules below apply to the derived values that still exist, until they are migrated.

### - Derived value configs MUST follow this structure
Each derived value has a key in the `ONYXKEYS.DERIVED` object and a type in the `OnyxDerivedValuesMapping` type in `ONYXKEYS.ts`, and a config in `ONYX_DERIVED_VALUES` in `src/libs/actions/OnyxDerived/ONYX_DERIVED_VALUES.ts`.

A derived value config MUST include:
1. The Onyx key for the derived value
2. An array of Onyx key dependencies (which can be any keys, including other derived values)
3. A `compute` function that takes an array of Onyx values for the dependencies and returns a derived value matching the declared type

### - Derived value computations MUST be pure and predictable
```typescript
// GOOD ✅
compute: ([reports, personalDetails]) => {
  // Pure function, only depends on input
  return reports.map(report => ({
    ...report,
    authorName: personalDetails[report.authorID]?.displayName
  }));
}

// BAD ❌
compute: ([reports]) => {
  // Don't use external state or cause side effects
  const currentUser = getCurrentUser(); // External dependency!
  sendAnalytics('computation-done'); // Side effect!
  return reports;
}
```

### - Derived value computations SHOULD handle edge cases properly
```typescript
// GOOD ✅
compute: ([reports, personalDetails]: [Report[], PersonalDetails]): DerivedType => {
  if (!reports?.length || !personalDetails) {
    return { items: [], count: 0 };
  }
  // Rest of computation...
}

// BAD ❌
compute: ([reports, personalDetails]) => {
  // Missing type safety and edge cases
  return reports.map(report => personalDetails[report.id]);
}
```

### - Derived values SHOULD be well-documented
- Explain the purpose and dependencies
- Document any special cases or performance considerations
- Include type annotations for better developer experience

### - Recompute rate is monitored in production
Every derived value flush passes through `detectOnyxDerivedLoop` (`src/libs/telemetry/detectOnyxDerivedLoop.ts`). If one derived key recomputes more than `RECOMPUTE_THRESHOLD` times inside `WINDOW_MS`, it reports `[OnyxDerived] recompute loop detected for <key>` once per key per session to Sentry (fingerprinted `['onyx-derived-loop', <key>]`) and to the server log, with a per-dependency count showing which dependency is driving the churn. Recomputes during app startup are ignored, since dependencies legitimately hydrate in bursts.

If your derived value trips it, look at the dependency counts to find which dependency recomputed the most. There are two common causes: the derived value depends on a key that updates much more often than it needs, or it depends on another derived value that in turn depends back on it.

## Onyx State Export

Users can export their Onyx state from **Settings → Troubleshoot → Export Onyx state** (used mainly to attach state to bug reports). Because Onyx holds sensitive data (credentials, tokens, banking data, personal details), the export is passed through `maskOnyxState` (`src/libs/ExportOnyxState/masking.ts`) which removes or masks fragile data before it ever leaves the device.

### - There are two ways the export masks data
The buckets below make more sense once you know how the two masking treatments differ.

**`maskFragileData` masks only what it recognizes.** It walks through a value and:
- Replaces fields whose *name* it knows (`firstName`, `lastName`, `phoneNumber`, `addressStreet`, `accountNumber`, `routingNumber`, `cardNumber`, `validateCode`, `source`, `name`, and others in `keysToMask`) with a random string of the same length.
- Swaps email addresses for fake ones, whether they appear as a value, as an object key, or inside a longer string.
- Randomizes amount fields like `amount` and `total`, and replaces report action `text` and `html` with `***`.
- Leaves everything else exactly as it was.

That last point matters. If a secret is stored under a field name it doesn't know about, it gets exported in cleartext. `MAPBOX_ACCESS_TOKEN` is the example: its secret lives in a field called `token`, which isn't in `keysToMask`, so it has to be removed instead.

**An export rule masks everything you don't ask to keep.** A rule lists an `allowList` of fields to keep and a `maskList` of fields to replace with a random string of the same length. Fields in neither list still get handled: objects are walked, numbers are randomized, dates become today's date, strings are masked, and anything else becomes `***`. Forgetting about a field means it gets masked rather than exported.

In short, write a rule when you can't be sure what every field holds, and use `maskFragileData` when you can.

### - Every Onyx key MUST be deliberately categorized for export
A key holding credentials and a key holding a boolean flag both need a decision made about them, and there's no default that's safe for both. So every top-level and `COLLECTION.*` key in `ONYXKEYS` goes into exactly one of four buckets in `src/libs/ExportOnyxState/masking.ts`.

**1. `onyxKeysToRemove` — dropped from the export.**
This is the most sensitive data that belongs to a user, so use this bucket for anything that might cause a security concern if it was leaked: credentials, access tokens and third-party secrets like the push notification ID, Stripe customer ID, Plaid and merge-HR link tokens, Onfido token and applicant ID, and the Mapbox access token. It's also the right choice when a value is a secret that neither masking treatment would catch. All `DERIVED` keys live here too, since they're recomputed from other keys and add nothing to a bug report.

**2. `ONYX_KEY_EXPORT_RULES` — keep some fields, mask the rest.**
Use this when a key holds a mix of PII and fields that are genuinely useful for debugging, like `SESSION` (where `accountID` is kept and the auth token is masked), `ACCOUNT`, `COLLECTION.REPORT`, `COLLECTION.TRANSACTION`, `USER_WALLET` and `CARD_LIST`. It's also the safer choice for a large or growing object, because a field added later gets masked on its own instead of quietly ending up in the export.

**3. `safeOnyxKeys` — exported as-is.**
Only use this when you're sure the value holds nothing personal: booleans, loading states, feature flags, enums, numeric IDs, timestamps and config values. Nothing is masked here, so one sensitive field anywhere in the value ends up in the export. If the value is a free-form string, or an object that's likely to grow, pick a different bucket.

**4. `onyxKeysToMaskFragileData` — handled by `maskFragileData`.**
Use this for everyday user data whose sensitive fields are ones `maskFragileData` already knows by name, such as personal details, drafts, report actions and policy data. Don't use it for a key holding a secret under a field name it won't recognize, as that belongs in `onyxKeysToRemove` or needs its own rule. When you're not sure every sensitive field is covered, write a rule.

### - When adding a new Onyx key you MUST place it in one of the four buckets
The coverage test in `tests/unit/ExportOnyxStateTest.ts` fails when a key exists in `ONYXKEYS` but isn't in any bucket, so a new key can't quietly pick up a default. Whoever adds it has to decide whether it should be masked.

Keep in mind that nothing reads `onyxKeysToMaskFragileData` at runtime, and adding a key to it doesn't mask anything by itself. It's written out by hand so the coverage test can tell the difference between a key that's meant to fall through to `maskFragileData` and one nobody has categorized yet.

### - Deciding a key is safe is a judgment call
A key in `safeOnyxKeys` is exported with no masking, so it MUST NOT hold credentials, tokens, banking data or personal details. No test can check this for you, because nothing in the test suite knows what fields a key actually holds, which makes it a decision someone has to make by reading the type. The `knownSensitiveKeys` denylist test covers the keys we already know are sensitive, and fails if one of them is ever moved into `safeOnyxKeys`.
