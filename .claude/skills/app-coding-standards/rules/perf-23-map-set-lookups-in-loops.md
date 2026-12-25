---
ruleId: PERF-23
title: Build a Map/Set for lookups inside loops
---

## [PERF-23] Build a Map/Set for lookups inside loops

### Reasoning

A linear scan (`.find`, `.some`, `.includes`, `.indexOf`, `.findIndex`, `.filter`) inside a callback or loop over another collection costs O(n × m). On a small test account both lists are short and the code looks fast, but workspaces with thousands of members, tags, categories, cards or expenses freeze the UI when it runs on render, on a tap or on a keystroke. Building a `Map` or `Set` once, before the loop, makes each lookup O(1) and the whole pass O(n + m).

[PERF-13](perf-13-hoist-iterator-calls.md) does not catch this, because the inner scan uses the iterator.

The scan is often not in the loop body but in a function the loop calls. A helper that takes an item and a whole collection and walks the collection to find what matches the item is a linear lookup, wherever it is defined. When the loop is itself inside another loop, or the helper reads a list stored on each element it visits (`getEmails(rule).includes(email)`), the factors multiply: members × steps × rules × emails per rule.

### Incorrect

```ts
// BAD: selectedMembers is scanned once per member
const options = members.map((member) => ({
    ...member,
    isSelected: selectedMembers.some((selected) => selected.accountID === member.accountID),
}));
```

```ts
// BAD: getIOUActionForTransactionID scans every report action for each transaction
const actions = transactions.map((transaction) => getIOUActionForTransactionID(reportActions, transaction.transactionID));
```

```ts
// BAD: includes runs once per transaction
const selected = Object.values(transactions).filter((transaction) => selectedReportIDs.includes(transaction.reportID));
```

```ts
// BAD: resolveHop walks every rule, and it runs for every step of every member's chain.
// Each visited rule also re-reads its own email list. Cost: members × steps × rules × emails per rule.
function resolveHop(submitter: string, previousApprover: string | undefined, rules: Rule[]) {
    for (const rule of rules) {
        if (!getSubmitterEmails(rule).includes(submitter)) {
            continue;
        }
        // ...
    }
}

for (const member of members) {
    let hop = resolveHop(member.email, undefined, rules);
    while (hop) {
        hop = resolveHop(member.email, hop.approver, rules);
    }
}
```

### Correct

```ts
// GOOD: build the Set once, look it up per member
const selectedAccountIDs = new Set(selectedMembers.map((selected) => selected.accountID));
const options = members.map((member) => ({...member, isSelected: selectedAccountIDs.has(member.accountID)}));
```

```ts
// GOOD: one index of IOU actions by transaction ID
const iouActionsByTransactionID = getIOUActionsByTransactionID(reportActions);
const actions = transactions.map((transaction) => iouActionsByTransactionID.get(transaction.transactionID));
```

```ts
// GOOD: group rules by submitter once, then each hop only visits that submitter's own rules
const rulesBySubmitter = groupRulesBySubmitter(rules);
for (const member of members) {
    const memberRules = rulesBySubmitter.get(member.email) ?? [];
    let hop = resolveHop(member.email, undefined, memberRules);
    while (hop) {
        hop = resolveHop(member.email, hop.approver, memberRules);
    }
}
```

### Keeping behavior unchanged

- `.find` returns the first match, so keep the first entry when building a Map: `if (!map.has(key)) map.set(key, value)`. For `.findLast`, keep the last one.
- If the old comparison normalized values (`normalizeLogin`, `toLowerCase`, decoded names), normalize once when building the Set and once per lookup. Never compare raw values to normalized ones.
- Build the Set from the same source the old code read, including pending and optimistic entries.
- In components and hooks, don't wrap the Set in `useMemo`: React Compiler already memoizes it.

---

### Review Metadata

Flag when ALL of these are true:

- A linear lookup runs inside a callback or loop over another collection (`.map`, `.filter`, `.forEach`, `.reduce`, `.some`, `.every`, `.find`, `.flatMap`, `for...of`, `for`, `while`, a `renderItem`, or a per-row/per-option callback such as `isSelected`).
- The lookup is one of:
  - `.find`, `.findLast`, `.some`, `.every`, `.includes`, `.indexOf`, `.findIndex`, `.filter` on an array that does not change during the loop
  - a helper that scans a collection, such as `getIOUActionForTransactionID`, `getIOUActionForReportID`, `getPolicyExpenseChat`, `getChatByParticipants`, `isPolicyApprover`, `isApproverOfOutstandingPolicyReports`, `getChildTransactions`
  - any other function, new or existing, that receives the loop item (or a value from it) together with a whole collection, and iterates that collection to find what matches the item. Open the callee to check: follow calls that receive a collection up to 3 levels, and cite the line that iterates it. A callee that only reads by key (`collection[id]`, `map.get(id)`) is not a scan, whatever its parameters look like. When the diff changes the callee, judge it from the diff: the checkout is the base branch, so Read shows the old code.
- Neither collection is bounded by a small constant. With nested loops, judge the outermost loop: a short inner loop, such as the steps of one approval chain inside a loop over all members, does not make the scan small.

The loop can be indirect: a function that does the scan, called from a loop in its caller, counts the same as a scan written in the loop body. Flag it only when the diff adds the scan, the loop, or the call that puts the scan in a loop. When the loop is in a caller outside the diff, Grep for its callers and name the loop in the comment.

Report one violation per scanning function, not one per caller. Anchor it on a changed line: the call inside the outermost loop when it is in the diff, otherwise the changed scanning line. If neither is in the diff, don't flag. List the other looping callers in the same comment.

**DO NOT flag if:**

- One of the collections is always a handful of items, such as a `CONST` list, filter values or a fixed set of options, or it is one record's own short list, such as the steps of one approval chain, one report's participants or the rules created for one approver.
- The lookup is already a `Map`, `Set` or object key lookup.
- The loop exits after the first iteration, or runs once outside of any loop.
- The inner array changes inside the loop, so an index would have to be rebuilt on every iteration anyway.
- The inner list belongs to the item being visited (`getEmails(rule).includes(email)` inside a loop over rules) and the outer loop runs once. Flag the outer scan when it repeats per item of another loop: the fix is to index the outer collection by that list's values, not to turn each small list into a `Set`.
- The scanned collection was already narrowed to the loop item through an index, such as `rulesBySubmitter.get(email)` or `rulesByPolicyID[policyID]`. Scanning that slice on every pass is the fix, not a violation.
- The callee's cost can't be traced (dynamic dispatch, a third-party library). Don't guess from the name.

**Fix:** build the `Map` or `Set` once, before the loop, from the same source and with the same normalization the old code used. If the same index is built in many places, use a shared helper such as `getIOUActionsByTransactionID` in `ReportActionsUtils`.

**Related:** [PERF-13](perf-13-hoist-iterator-calls.md) for calls that don't depend on the iterator, [PERF-11](perf-11-optimize-data-selection.md) for selector cost. This rule applies wherever the loop runs, including actions and pages opened once, because the N × M cost is paid each time. When [PERF-25](perf-25-hot-path-account-size.md) flags the same line, report only PERF-25. Otherwise report it here.

**Search Patterns** (hints for reviewers):
- `\.(map|filter|forEach|some|every|reduce|flatMap)\([^)]*=>[^;]*\.(includes|some|find|indexOf|findIndex)\(`
- `isSelected:\s*\w+\.(some|includes|find)\(`
- `getIOUActionFor(TransactionID|ReportID)\(`
- `getPolicyExpenseChat\(`
- `getChatByParticipants\(`
- `isPolicyApprover\(`
- `for \(const \w+ of Object\.(values|entries)\(\w+\)\)` inside a function whose parameters include both a single item or ID and a collection (confirm it iterates, not just reads by key)
- `while \(` loops that call a helper with a collection argument on each pass
