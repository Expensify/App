---
title: Explore Compliance Insights
description: See how Compliance insights track expense violations at submission and approval, and how to review flagged expenses and explore patterns with Concierge.
keywords: [Compliance insights, expense policy violations, Violations over time, Violations by submitter, Violations by approver, Top violations, Control plan, flagged expenses, AI insight cards, Explain]
internalScope: Audience is workspace admins and auditors. Covers reading Compliance visualizations on Control workspaces, interpreting submission and approval violations, reviewing flagged expenses, and using AI insight cards and Explain. Does not cover configuring expense rules.
contentType: topic
order: 7
---

# Explore Compliance Insights

Compliance insights show which expense policy violations were recorded when expenses were submitted or approved. Use them to spot recurring violations, see where they’re concentrated, and review the expenses behind a pattern. The date range uses the submission or approval date. Expenses can still appear if their violations have since been resolved.

## Who can see Compliance insights

Workspace admins and auditors can view compliance insights for Control workspaces they manage or audit.

## How to find Compliance insights 

In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Compliance**. 

You can filter Compliance insights by date range, comparison, workspace, and currency. [Learn how to filter Insights](/articles/new-expensify/insights/How-to-Use-Insights#how-to-filter-insights).

## What Violations over time shows

**Violations over time** shows how the number of expenses with violations changes over time.

Use **Compare** to see how the selected period compares with the **Previous period** or **Average**. The chart legend shows which comparison you’re viewing.

**Biggest changes** compares violation counts with each item's own average when enough history is available. Submitters and approvers appear only after three prior active months.

1. Select a period to open its details panel.
2. Select the current grouping beside **Biggest changes**, choose **Violation types**, **Submitters**, or **Approvers** from the available options, then select **Apply**.
3. Select a row to investigate that item.

## What Violations by submitter and Violations by approver show

- **Violations by submitter** shows the five members who submitted the most expenses with violations.
- **Violations by approver** shows the five members who approved the most expenses that still had violations at the time of approval.

Both visualizations require an eligible workspace with at least two members. **Violations by approver** also requires approvals to be enabled.

## What Top violations shows

**Top violations** ranks violation types by frequency. Each row shows the type’s share of violations, the number of affected expenses, and the amount associated with those expenses. An expense with multiple violation types can appear in more than one row.

If Compliance covers one workspace you administer and **Rules** are enabled, select a **Top violations** row to see the workspace rule in **Summary**, when available. Select **Edit rule** to open the rule’s settings.

To leave out violation types from **Top violations**, select **More (⋮) > Exclude**, select the types, then select **Apply**. These exclusions carry over to **View on Spend**; an expense with another violation type can still appear under that type.

## How submission and approval data affect the visualizations

**Violations over time** and **Top violations** can each show violations recorded at submission or at approval. On either visualization, select **More (⋮) > Violations by**, choose **Submitters** or **Approvers**, then select **Apply**. The active selection appears below the title and applies to that visualization only. AI insight cards can draw from both submission and approval data.

## How to review flagged expenses

In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Compliance**. Select a data point or table row to open the details panel, which lists **Flagged expenses**. Select an expense to investigate it, or select **View all** when available to open matching results in **Spend**.

For **Violations by submitter**, **Violations by approver**, and **Top violations**, the details panel also shows **Recent history** for the selected member or violation type. Select **View all** in **Recent history** to review matching flagged expenses grouped by period in **Spend**.

## What Compliance AI insight cards show

AI insight cards highlight changes in recorded violations and show where violations are concentrated by type, submitter, or approver. Rules identify patterns in your expense data, and AI summarizes them. Open the flagged expenses to investigate what might explain a pattern.

## How to ask Concierge about Compliance insights

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Compliance**.
2. Review the cards above the visualizations. On mobile, swipe across the row to see more cards.
3. Select **Explain** on a card or the **Explain** icon on a visualization to discuss it with Concierge.

When you open **Explain** from a visualization, Concierge receives the selected insight, date range, workspace, and currency. Include the **Compare** or **Group by** selection in your question if it matters to what you’re asking. 

## How to export Compliance visualization data

Once a visualization loads, select **More (⋮) > Download CSV** to export its data. 

# FAQ

## Why is a Compliance visualization empty?

Check **Date** and **Workspace** for a Control workspace with recorded violations in the selected period. For **Violations over time** or **Top violations**, check whether **Violations by** is set to **Submitters** or **Approvers**. For **Violations by submitter** or **Violations by approver**, check that the workspace meets the membership and approval requirements above.

## Where did the Violations by submitter report on Spend go?

Select **Insights > Compliance** to find **Violations by submitter**. To review the underlying expenses in **Spend**, select **More (⋮) > View on Spend** on the visualization.
