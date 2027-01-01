---
ruleId: CONSISTENCY-23
title: Name new components for their purpose
---

## [CONSISTENCY-23] Name new components for their purpose

### Reasoning

A component's name should help callers tell what it renders or what role it serves without reading its implementation. A name can match its filename and export and still obscure that purpose. [CONSISTENCY-9](consistency-9-file-naming.md) checks file and export alignment; [CONSISTENCY-20](consistency-20-function-names.md) checks verbs in function names and excludes React components.

### Incorrect

- `DataPanel` for a shared panel that only summarizes workspace distance rates. At a call site, the name gives no clue which data it shows.
- `WorkspaceMemberPicker` for a list that only displays workspace members and never lets the user select one.

### Correct

- `DistanceRateSummary` identifies what the panel shows.
- `WorkspaceMemberList` describes what the list does without promising selection.
- `Header` is clear for a private component used only as the header in `WorkspaceMembersPage.tsx`. A shared layout primitive can also have a short name such as `Divider`.

---

### Review Metadata

Flag ONLY when the diff introduces a new React component declaration and the reviewer can verify one of these issues from its props, rendering, or usage:

- A placeholder or generic name hides the component's specific purpose even in the context where it is used.
- The name implies a different subject, UI role, or user action than the component actually provides.

Comment on the new declaration. Explain what the name leaves unclear or incorrectly implies, and suggest a specific name grounded in the component's actual purpose.

**DO NOT flag if:**

- The name is concise or conventional and clear in context, including local subcomponents, genuinely generic primitives, and established App terminology.
- The component already exists and is edited, moved, re-exported, or given another platform implementation under the same name.
- The name is fixed by an external contract, or the difference is a wording preference that does not change what a caller would infer. Do not require a particular suffix or a feature prefix by default.
- The declaration is a hook, render helper, or other non-component function, or appears only in a test, mock, or story.

**Search Patterns** (hints for reviewers):
- Added PascalCase function or variable declarations in `.tsx` or `.ts` files, including existing files. Look for JSX or React element creation such as `createElement`, then confirm from usage that the declaration is a component before judging the name.
