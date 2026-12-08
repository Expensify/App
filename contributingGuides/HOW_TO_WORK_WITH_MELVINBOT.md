# Working with MelvinBot on App Issues

MelvinBot (Melvin) is Expensify's AI agent for App GitHub issues. On many open-source jobs, Melvin posts the first proposal automatically. This guide explains how contributors, Contributor+ (C+), and internal engineers work together on those issues.

Clearly documenting the process helps us move efficiently by preventing all of us from wasting time on incorrect solutions. Internal engineering approval is required on Melvinbot proposals because we usually have the most context to know whether a solution aligns with our best practices.

For general contributor workflow (proposals, payment, PR standards), see [CONTRIBUTING.md](./CONTRIBUTING.md). For C+ responsibilities, see [HOW_TO_BECOME_A_CONTRIBUTOR_PLUS.md](./HOW_TO_BECOME_A_CONTRIBUTOR_PLUS.md).

## Roles

| Role | Responsibility on Melvin issues |
|------|----------------------------------|
| **MelvinBot** | Posts the first proposal on the issue. Implements the accepted solution when asked. Opens a draft PR under the requesting C+ member's GitHub account and personal fork. |
| **Contributor** | May submit their own proposal if they have a meaningfully different approach. Must not open a PR until a proposal is accepted and they are hired on the job. |
| **Contributor+ (C+)** | Reviews proposals (Melvin's and any contributor proposals) using the same standards as any other job. Recommends acceptance to the CME. After the CME approves, asks Melvin to implement, then owns the PR as the human author before sending it for final review. |
| **Contributor Manager Engineer (CME)** | Reviews and approves proposals (same as any other App job). After implementation, reviews and merges the PR. |

Only Expensify employees, C+ members, and backend contributors can trigger Melvin with `@MelvinBot` comments on GitHub.

## Workflow overview

```
Issue opened → Melvin posts proposal → C+ reviews proposal(s)
    → C+ recommends acceptance (🎀👀🎀) → CME approves proposal
    → C+ asks Melvin to implement (only after CME approval)
    → Not accepted: C+ or CME explains why
→ Melvin opens a draft PR with C+ as the GitHub author
→ C+ tweaks, tests, and updates the PR description and author checklist
→ C+ marks the PR Ready for review → internal engineer reviews and merges
```

## Phase 1: Proposal review

Follow the **same proposal review process** as any other App job, but remember to review the MelvinBot proposal first, and then review in first-come-first-serve review order for proposals posted after the `Help Wanted` is applied (see [CONTRIBUTING.md](./CONTRIBUTING.md#propose-a-solution-for-the-job)).

1. Use the [proposal template](./PROPOSAL_TEMPLATE.md) criteria: clear root cause, concrete solution, no code diffs.
2. C+ reviews Melvin's proposal with the same rigor as a contributor proposal. Do not approve proposals that lack a satisfying root-cause explanation.
3. Contributors may still post proposals if they have a **meaningfully different** approach (see [CONTRIBUTING.md](./CONTRIBUTING.md#propose-a-solution-for-the-job)).
4. **No one opens a pull request** until a proposal is accepted by the CME (same as any other App job; see [CONTRIBUTING.md](./CONTRIBUTING.md#propose-a-solution-for-the-job)).
5. If Melvin's proposal is not acceptable, the C+ can review proposals from other contributors, or iterate with Melvin by tagging `@MelvinBot` on the issue, explaining the needed changes, and asking it to update its proposal or post a new one until it is satisfactory.

### C+ reviews and recommends

The C+ reviews Melvin's proposal with the same rigor as a contributor proposal. Follow the [proposal template](./PROPOSAL_TEMPLATE.md) review instructions.

When the C+ is satisfied with Melvin's proposal, they recommend it to the CME by posting `🎀👀🎀` on the issue. That triggers CME assignment for the job.

### After the CME approves the proposal

Once the assigned CME has approved Melvin's proposal (the same acceptance step as for any contributor proposal), the C+ comments on the issue asking Melvin to implement. Include a link to the specific proposal comment so Melvin implements the latest version (Melvin may post a new proposal when asked to update). For example:

```
@MelvinBot please implement your proposal at https://github.com/Expensify/App/issues/12345#issuecomment-6789012345
```

Adjust the wording if needed, but the comment must mention `@MelvinBot`, link to the proposal comment, and clearly request implementation.

## Phase 2: C+ owns the pull request

Melvin opens a draft PR linked to the issue using the requesting C+ member's GitHub account and personal fork. The C+ is the GitHub author and can edit the PR description directly.

Before requesting final review, the assigned C+ must:

1. **Manually tweak the PR** if Melvin's implementation needs corrections. Comment on the pull request, tag `@MelvinBot`, and explain the needed changes so Melvin can update the code.
2. **Test the change** on all required platforms (see [CONTRIBUTING.md](./CONTRIBUTING.md#make-sure-you-can-test-on-all-platforms)).
3. **Complete every step** in the PR Author Checklist (see [Updating the PR description and checklist](#updating-the-pr-description-and-checklist) below). Add screenshots and videos to the PR description as evidence of testing.
4. **Review the code** against [PR Review Guidelines](./PR_REVIEW_GUIDELINES.md) and [PR Authoring & Reviewing Best Practices](./PR_AUTHOR_REVIEWER_BEST_PRACTICES.md).

The C+ is accountable for the PR quality, the same as any contributor who authored a PR. A separate Reviewer Checklist is not required for this flow. The C+ records their testing in the PR description and author checklist.

### Updating the PR description and checklist

Edit the PR description directly to add test steps, QA steps, screenshots, videos, and the completed PR Author Checklist. Follow the [PR template](../.github/PULL_REQUEST_TEMPLATE.md).

The PR description is the source of truth for what was tested and checked. Keep it up to date as the implementation changes.

## Phase 3: Internal review and merge

When testing and the PR description are complete, the C+ marks the draft PR **Ready for review**. This is the handoff to internal engineering review. The C+ does not approve their own PR.

1. PullerBear requests review from the internal engineer assigned to the linked issue, or selects an internal engineer when none is assigned. It does not request another C+ review.
2. The internal engineer follows the normal internal review process, checks the code and testing evidence in the PR description, then approves and merges the PR.
3. Payment and regression checklists follow the standard rules in [CONTRIBUTING.md](./CONTRIBUTING.md).

### No additional contributor or C+ PR review

We intentionally do **not** add a second round of contributor or C+ PR review on top of the CME review. Prior discussions did not surface a problem that extra review would solve, and an additional review step would add cost and delay without clear benefit. The C+ self-review before submission, combined with CME review, is the intended quality gate.

## Related documentation

- [CONTRIBUTING.md](./CONTRIBUTING.md) — full contributor workflow
- [PROPOSAL_TEMPLATE.md](./PROPOSAL_TEMPLATE.md) — proposal format and C+ review instructions
- [AI Etiquette](./AI_ETIQUETTE.md) — accountability for AI-assisted work
- [AI Reviewer philosophy](./philosophies/AI-REVIEWER.md) — automated PR feedback vs human review
