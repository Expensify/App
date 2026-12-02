---
title: View the Efficiency Dashboard
description: Use the Efficiency dashboard in Insights to understand report submission, approval, and payment times and identify workflow delays.
keywords: [Efficiency dashboard, Insights, workflow efficiency, average processing time, longest to submit, slowest to approve, most time to pay, report processing time]
internalScope: Audience is workspace admins and auditors. Covers accessing the Efficiency dashboard, interpreting report workflow durations and rankings, and using comparisons and Explain. Does not cover configuring workflows or investigating individual reports through search.
contentType: task
platform: new-expensify
order: 9
---

# View the Efficiency Dashboard

The **Efficiency** dashboard in **Insights** shows how long expense reports take to move through submission, approval, and payment. Use it to spot delays and understand which workflow stages need attention.

## Who can use the Efficiency dashboard

Workspace admins and auditors can view efficiency data for their workspaces on all workspace plans. Unlike Compliance, Efficiency doesn't require the Control plan. Being an approver alone doesn't provide access.

## How to open the Efficiency dashboard

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights**.
2. Select **Efficiency**.
3. Adjust **Date** and **Workspace** to choose the reports to review.
4. Use **Compare** to compare with the **Previous period** or **Average**.

The date range selects reports by their creation date, not their expense dates or the dates they were submitted, approved, or paid. For example, a report created in October and paid in November contributes to the October creation-date group once its payment time is available.

For shared controls, [learn how to use Insights](/articles/new-expensify/insights/How-to-Use-Insights).

## What the Efficiency charts show

| Chart | What to review |
| --- | --- |
| **Workflow efficiency** | Average time spent in each measured stage, grouped over time in a stacked bar chart. |
| **Average processing time** | Average duration for each workflow stage across the selected reports. |
| **Longest to submit** | The five submitters with the longest average time from report creation to submission. |
| **Slowest to approve** | The five approvers with the longest average time to complete their approval steps. |
| **Most time to pay** | The five payers with the longest average time from approval to the recorded payment action. |

Approval charts depend on approvals being enabled for a workspace in scope. **Most time to pay** depends on payments being enabled. Some charts or stages may not appear for your workspace configuration.

## How to interpret Efficiency processing times

The stage labels represent these intervals:

- **Submitted:** Report creation to submission.
- **Approved:** Submission to approval.
- **Paid:** Approval to the recorded payment action. This isn't the time until funds arrive in a bank account.

Only completed, measurable stages contribute to their averages. A report that hasn't been paid doesn't add a zero payment time. Different stages can therefore include different sets of reports; adding their averages isn't necessarily the average end-to-end time for one common set of reports.

**Slowest to approve** measures individual completed approval steps, including steps that forward a report to another approver. It isn't the same calculation as the full **Approved** stage, and a report with multiple approval steps can contribute more than once.

## How to explore Efficiency findings

AI insight cards can highlight faster or slower processing, improving or worsening trends, and unusually fast or slow periods. Select **Explain** on a card, or the **Explain** icon on a chart, to discuss the finding with Concierge.

Efficiency charts don't open individual reports, **Details**, or **View on Spend**. To download a loaded chart's data, select **More (⋮) > Download CSV**.

[Learn how to use AI insight cards and Explain](/articles/new-expensify/insights/Use-AI-Insight-Cards-and-Explain).

# FAQ

## Why is an Efficiency stage empty?

There may be no completed, measurable actions for that stage among reports created in the selected date range. Check the workspace configuration and try a wider date range. A missing duration doesn't mean the stage took no time.

## Why don't I see Efficiency AI insight cards?

Cards need enough comparable report-workflow history, a pattern that meets the detection rules, and a date range ending before today (UTC). Select a completed period with report activity. Charts can still appear without AI cards.
