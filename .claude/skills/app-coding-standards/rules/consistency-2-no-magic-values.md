---
ruleId: CONSISTENCY-2
title: Use named constants instead of magic numbers and strings
---

## [CONSISTENCY-2] Use named constants instead of magic numbers and strings

### Reasoning

Magic numbers and strings reduce code readability and maintainability. Replacing them with named constants or documented values improves clarity and makes future changes easier.

When a value already has a named constant, in the repository or in a library it uses (e.g. `expensify-common`, `react-native-onyx`), use the constant instead of writing the literal. This covers Onyx keys, report and report action types, states and statuses, routes, error messages, and any other value that has a constant. A literal that duplicates a constant can't be found by searching for the constant, and breaks silently when the constant's value changes. When a new literal is used in more than one place and has no constant yet, add one next to the related constants (e.g. in `CONST`) and use it everywhere. If the constant exists but is not exported from its module, export it and use it.

### Incorrect

```tsx
function fetchData() {
  if (attempts < 3) {
    return apiCall({ timeout: 5000 });
  }
}

const [session] = useOnyx('session');

if (reportAction?.actionName === 'ADDCOMMENT') {
  // ...
}
```

### Correct

```tsx
const MAX_RETRY_ATTEMPTS = 3;
const API_TIMEOUT_MS = 5000;

function fetchData() {
  if (attempts < MAX_RETRY_ATTEMPTS) {
    return apiCall({ timeout: API_TIMEOUT_MS });
  }
}

const [session] = useOnyx(ONYXKEYS.SESSION);

if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) {
  // ...
}
```

---

### Review Metadata

Flag ONLY when ALL of these are true:

- The PR adds or changes a hardcoded string or number, including in a type position (e.g. `ReportAction<'ADDCOMMENT'>` should be `ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>`)
- ANY of these is true:
  - A named constant with the same value and meaning already exists in the repository or a library it uses
  - The value has no constant, is not self-explanatory, and is used in more than one place (in the PR or already elsewhere in the codebase). This never applies to `''`, `0`, `1`, `true`, `false`, `null` and `undefined`
  - The value has no constant, is not self-explanatory, and is not documented with a comment

Before flagging, search for a constant whose value is the literal (e.g. `git grep "'ADDCOMMENT'" src/CONST src/ONYXKEYS.ts src/ROUTES.ts`). When one exists, name it in the comment, and if it is not exported from its module, ask to export it. Do not suggest a constant that only has the same value by coincidence but means something else (e.g. `0` as a count or index is not `CONST.DEFAULT_NUMBER_ID`).

**DO NOT flag if:**

- The line already existed and the PR only moves or reformats it
- The literal is in a comment or a log message
- The literal is user-facing text, a translation key or copy in `src/languages/*`, or AI prompt text. Hardcoded user-visible copy is CONSISTENCY-7, not this rule
- The literal is an expected value in a test that pins an external contract (e.g. an API response or a value stored by the backend), or in a test that checks a constant's own value
- The value is self-explanatory (e.g., `0`, `1`, `true`, `false`) and has no constant with the same meaning
- The value is part of configuration or environment variables and no constant with the same meaning exists
- The literal defines a new constant and no constant with the same value and meaning exists yet

**Overlap with CONSISTENCY-3:** a literal that duplicates a constant's value, or a literal repeated in several places, is CONSISTENCY-2 only.

**Search Patterns** (hints for reviewers):
- Hardcoded numbers/strings that are not self-explanatory or that match a constant's value
- Literals compared to `actionName`, `type`, `chatType`, `stateNum`, `statusNum` or passed to `useOnyx`, `Onyx.merge`, `Onyx.set`, `Navigation.navigate`
- Values defined in `src/CONST/index.ts`, `src/ONYXKEYS.ts`, `src/ROUTES.ts`, or `expensify-common`'s `CONST`
