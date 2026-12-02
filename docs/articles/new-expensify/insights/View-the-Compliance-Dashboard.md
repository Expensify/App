---
title: View the Compliance Dashboard
description: Use the Compliance dashboard in Insights to review violations recorded at submission and approval, compare patterns, and investigate flagged expenses.
keywords: [Compliance dashboard, Insights, violations over time, top violations, violations by submitter, violations by approver, Control plan, flagged expenses]
internalScope: Audience is workspace admins and auditors. Covers accessing and interpreting the Compliance dashboard on Control workspaces, selecting submission or approval data, and investigating flagged expenses. Does not cover configuring expense rules or detailed AI signal calculations.
contentType: task
platform: new-expensify
order: 8
redirect_from:
  - /articles/new-expensify/insights/View-the-Violations-by-submitter-report
  - /articles/new-expensify/insights/View-the-Violations-by-submitter-report/
---

# View the Compliance Dashboard

The **Compliance** dashboard in **Insights** shows where expense policy violations occur. Use it to identify recurring violations and review patterns across submitters and approvers.

## Who can use the Compliance dashboard

Workspace admins and auditors can view compliance data for Control workspaces they manage or audit. Being an approver alone doesn't provide access to this dashboard.

Collect workspaces show an upgrade prompt instead of compliance charts. If you manage workspaces on different plans, select an eligible Control workspace to review its data.

## How to open the Compliance dashboard

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights**.
2. Select **Compliance**.
3. Adjust **Date**, **Workspace**, and **Compare** to choose the data and comparison to review.

The dashboard uses violations recorded when expenses were submitted or approved. Its date range follows those submission or approval dates, not the expenses' transaction dates. It isn't a list of only the violations that remain unresolved today.

For shared controls, [learn how to use Insights](/articles/new-expensify/insights/How-to-Use-Insights).

## What the Compliance charts show

| Chart | What to review |
| --- | --- |
| **Violations over time** | How the number of expenses with violations changes over time. The headline separately shows the number of violations and the number of affected expenses. |
| **Violations by submitter** | Which submitters have the most expenses with violations recorded at submission. |
| **Violations by approver** | Which approvers have the most expenses with violations recorded at approval. |
| **Top violations** | Which violation types occur most often, with their share, affected expense count, and amount. |

An expense with multiple violation types can contribute to more than one row in **Top violations**. Violation totals and affected expense counts therefore aren't interchangeable. Amounts provide additional context; the charts rank counts, not spending amounts.

The member charts show up to five results. **Violations by submitter** requires a workspace with at least two members. **Violations by approver** also requires approvals to be enabled.

## How to compare submission and approval violations

On **Violations over time** or **Top violations**:

1. Select **More (⋮)** on the chart.
2. Select **Violations by**.
3. Choose **Submitters** or **Approvers**, then select **Apply**.
4. Review the selection beneath the chart title.

Each chart has its own selection. This doesn't change the fixed **Violations by submitter** and **Violations by approver** charts or the dashboard's AI insight cards.

Use **Compare** to review changes against the **Previous period** or **Average**. Read the chart key to identify the comparison shown.

## How to investigate flagged expenses

Select a chart data point or table row to open **Details**, then review **Flagged expenses**. Select an expense to investigate it, or **View all** when available to open the matching results in **Spend**.

To open a chart's underlying results directly, select **More (⋮) > View on Spend**. To download a loaded chart's data, select **More (⋮) > Download CSV**.

AI insight cards can highlight recurring violations, concentrations, or changes over time. Select **Explain** on a card, or the **Explain** icon on a chart, to discuss it with Concierge.

[Learn how to use AI insight cards and Explain](/articles/new-expensify/insights/Use-AI-Insight-Cards-and-Explain).

# FAQ

## Why can't I see the Compliance dashboard or its charts?

Check that you're a workspace admin or auditor. Compliance charts require an eligible Control workspace in the selected scope; Collect workspaces show an upgrade prompt. Member charts also depend on workspace membership and approval settings.

If charts appear but contain no data, check your date range and workspace selection. There must be recorded submission or approval violations matching those filters.

## Where did the Violations by submitter report on Spend go?

Violation insights moved to **Insights > Compliance**. Use **Violations by submitter** there, or open its underlying results in **Spend**.
