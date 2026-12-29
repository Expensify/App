---
ruleId: CONSISTENCY-14
title: Explain code with names and hard checks (types, tests, lint), not comments
---

## [CONSISTENCY-14] Explain code with names and hard checks (types, tests, lint), not comments

### Reasoning

Nothing checks a comment. When the code changes, the comment goes out of date, and an edit that ignores it still passes CI. A clear name shows what the code does, and a hard check (a type, test or lint rule) fails when someone breaks what the comment only warned about.

### Incorrect

```tsx
// Only active members can be assigned
users.filter((user) => user.isActive && !user.isGuest).forEach(assignTask);
```

### Correct

```tsx
const assignableUsers = users.filter((user) => user.isActive && !user.isGuest);
assignableUsers.forEach(assignTask);
```

---

### Review Metadata

Flag EVERY comment the changed code adds or rewords: `//`, `/* */` and `{/* */}`, on its own line or after code. Judge only whether an exception below applies, never whether the comment is useful, short or well written. Search the diff for every added comment and check them one by one.

Report each comment separately, counting consecutive `//` lines as one, and propose the change to the code that replaces it:

- **It says what the code does:** rename, or name the value or condition, and show the new code. Extract a function only when it has more than one caller. If the code already says it, delete the comment.
- **It says why, or warns about something:** add a hard check, and name the exact type, test case or lint rule that fails when someone breaks it.
- **It describes a constraint outside our control**, such as a browser or library bug: extract the workaround into a function named after it, with a link to the bug report or docs in its JSDoc.

Never ask the author to add or expand a `//` comment.

**DO NOT flag if:**

- The comment is JSDoc (`/** */`), which [CONSISTENCY-10](consistency-10-jsdoc.md) covers
- A tool reads the comment, or it is the reason on the same line as a tool directive (e.g. `// @ts-expect-error`, `// no default`, `// @context` in `src/languages/en.ts`, `// eslint-disable-next-line <rule> -- <reason>`)
- It is a `TODO` or `FIXME`, which [CONSISTENCY-11](consistency-11-no-todo-comments.md) covers
- It is a `// Given`, `// When` or `// Then` comment in a test, or an `// And` that continues one
- The same text was removed elsewhere in the diff, so it was only moved or re-indented

**Search Patterns** (hints for reviewers):
- `//`, `/*` and `{/*` on added lines
