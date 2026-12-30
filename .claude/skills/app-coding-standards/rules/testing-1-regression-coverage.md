---
ruleId: TESTING-1
title: Cover concrete behavior changes with regression tests
---

## [TESTING-1] Cover concrete behavior changes with regression tests

### Reasoning

An automated test protects a feature or fix when it exercises the changed behavior and checks the outcome that would be wrong if the behavior were lost. A passing suite or a covered line can still miss that outcome. See [When to Write a Test](../../../../tests/README.md#when-to-write-a-test).

### Incorrect

A reimbursement form starts rejecting zero amounts. The modified tests check that the form renders and submits a positive amount, but none tries to submit zero. An unrelated test edit or execution of the validator for positive amounts would not catch the regression.

### Correct

In the existing reimbursement form suite, enter zero and try to submit. Assert that the validation error appears and that no reimbursement is submitted. A unit or integration test is sufficient if it exercises the affected path and checks the relevant outcome.

### Exempt examples

- A new entry point opens the expense form. An unchanged integration suite checks every registered entry point, submits an empty amount through each, and asserts that no request is sent. No additional test is needed for that validation behavior.
- A button's padding changes without changing when it appears or what pressing it does. No regression assertion is needed for this rule.

---

### Review Metadata

Flag ONLY when ALL of these are true:

- A diff under `src/` changes what the app does for a concrete input or state, such as validation, permissions, navigation, or a data update or rollback.
- You can name the input or state and expected outcome, and identify a practical way to exercise and assert it with the existing test tools.
- You searched for relevant tests and inspected both the existing assertions and any relevant test changes in the diff. No assertion exercises the affected scenario and checks the expected outcome. A test filename, smoke test, or coverage percentage alone does not establish coverage or a gap.

Comment once per distinct gap on the added or modified source line that introduces it (the right side of the diff). If a removal changes the behavior, use a related added or modified source line. Skip the finding if there is no such line. State the scenario and expected outcome, and suggest extending a relevant suite when one exists.

**DO NOT flag if:**

- An existing or new assertion exercises the changed behavior and would fail if it regressed.
- The change only affects copy, styling, types, or implementation structure and leaves the relevant behavior unchanged.
- The expected outcome or a practical automated test is unclear, or the relevant coverage cannot be assessed.
- The PR qualifies for the [deploy blocker exception](../../../../tests/README.md#when-to-write-a-test), which allows automated tests in a follow-up PR.

**Search Patterns** (hints for reviewers):
- Changed validation, permission, or fallback branches; navigation targets; optimistic updates and rollbacks
- Changed function or component names and their callers in `tests/` and any test files in the diff
