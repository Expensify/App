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

Flag ONLY when ALL of these are true:

- The changed code adds a comment, or rewrites one so it explains something new
- The comment explains what the code does or why it is there
- You can name the replacement: a rename or extraction, a hard check (a narrower type, a test that fails without the code, a lint rule), or deleting the comment because the code already says it

Name that replacement in the review comment. When several comments need the same fix, post it once and list the other places. Never ask the author to add or expand a comment.

**DO NOT flag if:**

- A tool reads the comment, or it is the reason for a tool directive (e.g. `// @context` in `src/languages/en.ts`, `eslint-disable-next-line <rule> -- <reason>`)
- The comment links to a constraint outside our control, such as a browser or library bug
- [CONSISTENCY-10](consistency-10-jsdoc.md) covers it (JSDoc, prop and type member docs) or [CONSISTENCY-11](consistency-11-no-todo-comments.md) does (`TODO`)
- The comment is a `// Given`, `// When` or `// Then` comment in a test
- The comment was only moved or reformatted

**Search Patterns** (hints for reviewers):
- Added `//`, `/* */` and `{/* */}` comments
