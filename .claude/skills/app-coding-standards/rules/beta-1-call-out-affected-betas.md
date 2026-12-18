---
ruleId: BETA-1
title: Call out changes that affect another beta feature
---

## [BETA-1] Call out changes that affect another beta feature

### Reasoning

Many features are gated behind betas (`isBetaEnabled(CONST.BETAS.*)`, `isBetaEnabledOrUnknown()`, including checks exposed by `usePermissions()`). A PR can change shared code that another beta feature uses, while the author and testers don't have that beta enabled. Naming the affected beta lets the author test that feature too. This is a testing advisory, not evidence that the changed code is incorrect.

### Incorrect

The PR changes a shared helper's behavior for a flow gated by `CONST.BETAS.ASAP_SUBMIT`, but its Tests section covers only the expense report header and never mentions the affected beta flow.

### Correct

The author tests the affected flow and names the beta, flow, and result in the PR's Tests section, for example:

```markdown
### Tests
- CONST.BETAS.ASAP_SUBMIT: submitted a report through the affected flow and verified that the updated report title is displayed correctly.
```

See [Working on beta features](https://github.com/Expensify/App/blob/4e18552d3ce36e7a70abdda0c3d9a5afc698020d/contributingGuides/CONTRIBUTING.md#L32-L33) for local testing guidance. Test the actual affected branch; explicit-only and exclusion betas are not enabled by the `all` beta alone.

---

### Review Metadata

Flag only when a concrete behavior change affects a feature gated behind a beta that is not the feature the PR is about:

- the changed code is, or runs inside, another beta's check, or
- the changed code is a shared function, hook or component with a direct caller whose affected behavior is gated by another beta's check

To find these, check the code around the change even when the diff has no beta check:

1. For every function, hook or component whose behavior the PR changes, Grep for its callers.
2. Check whether each direct caller runs behind a beta check. Go at most one level up from the changed code; do not follow callers of callers.

These checks read code outside the diff, but the advisory must still be anchored to a changed line.

Require evidence of the relevant gated usage, not just a beta check elsewhere in the caller's file. `usePermissions()` is a discovery hint, not proof that every permission it exposes is a beta check.

Only flag when the affected beta, its relevant gated usage and a concrete behavior change are all confirmed. If any of them can't be confirmed, do not flag, even when unsure.

Before flagging, read the PR title and description (`gh pr view --json title,body`) to check the exclusions below. For a local review, use the draft PR title and description if they were supplied; if not, still post the advisory and note in its body that the PR description was not checked.

**DO NOT flag if:**
- The PR description already names the affected beta.
- There is no behavior change (for example, a behavior-preserving refactor, type-only change, or rename).
- The beta is the feature the PR is about.
- The only relevant caller is a test.

Post one advisory per changed function, hook or component, grouping all affected betas rather than posting per caller. For a change outside those constructs, group by the changed beta check. Name each beta (`CONST.BETAS.*`), point to where its code uses the changed code (`file:line`), and describe the concrete impact on the affected users. Exclusion betas disable features, so the affected feature's users can be those without the beta; check the branch polarity.

Use this body instead of the reviewer's default ❌ format. Do not request changes to correct code merely to clear this advisory.

```
### ⚠️ BETA-1 [(docs)](https://github.com/Expensify/App/blob/main/.claude/skills/app-coding-standards/rules/beta-1-call-out-affected-betas.md)

<Affected betas, their gated usage locations, and concrete impact on the affected users, grouped per changed function>

Please test these affected flows and document the beta names and results in the PR's Tests section. No code change is required merely to clear this advisory.
```

**Search Patterns** (hints for reviewers):
- `isBetaEnabled(` / `isBetaEnabledOrUnknown(`
- `CONST.BETAS.`
- `usePermissions()`
