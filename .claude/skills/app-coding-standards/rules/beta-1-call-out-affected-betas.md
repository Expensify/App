---
ruleId: BETA-1
title: Call out changes that affect another beta feature
---

## [BETA-1] Call out changes that affect another beta feature

### Reasoning

Many features are gated behind betas (`isBetaEnabled(CONST.BETAS.*)`, `Permissions.canUse*`, `usePermissions()`). A PR often changes shared code (`ReportUtils`, `IOU`, `SearchUIUtils`) that is also used behind a beta for a different feature. That feature changes too, but the author and the testers don't have its beta on, so nobody sees it. Naming the affected beta in the review lets the author check that feature as well.

### Incorrect

```tsx
// The PR is about the expense report header and changes a shared helper.
// The helper is also used behind CONST.BETAS.ASAP_SUBMIT, and the PR doesn't mention it.
function getReportTitle(report: Report) {
    return report.reportName ?? '';
}
```

### Correct

The same change, with the review naming `CONST.BETAS.ASAP_SUBMIT`, where that code runs, and what changes for users of that beta, so the author can check that feature too.

---

### Review Metadata

Flag when the changed code affects a feature gated behind a beta that is not the feature the PR is about:

- the changed code runs inside a branch or component behind another beta's check, or
- the changed code is a shared function, hook or component that is called from code behind another beta's check, or
- the change adds, removes or changes another beta's check

To find these, check the code around the change even when the diff has no beta check:

1. For every function, hook or component whose behavior the PR changes, Grep for its callers.
2. Check whether each caller runs behind a beta check, or is itself called from code behind one. Go at most two levels up from the changed code.

The comment must name the beta (`CONST.BETAS.*`), point to where that beta's code uses the changed code (`file:line`), and say what changes for users of that beta.

**Search Patterns** (hints for reviewers):
- `isBetaEnabled(` / `isBetaEnabledOrUnknown(`
- `CONST.BETAS.`
- `Permissions.canUse` / `canUseAllBetas`
- `usePermissions()`
- Callers of a changed function (Grep for its name) inside code behind one of the checks above
