---
title: Explore Compliance Insight
description: Understand recorded expense violations with Compliance insights, and use AI insight cards and Explain to investigate compliance patterns.
keywords: [Compliance insights, Violations over time, Violations by submitter, Violations by approver, Top violations, Control plan, flagged expenses, AI insight cards, Explain]
internalScope: Audience is workspace admins and auditors. Covers interpreting Compliance visualizations on Control workspaces, selecting submission or approval data, investigating flagged expenses, and Compliance AI insight cards and Explain. Does not cover configuring expense rules.
contentType: topic
platform: new-expensify
order: 7
redirect_from:
  - /articles/new-expensify/insights/View-the-Compliance-Dashboard
  - /articles/new-expensify/insights/View-the-Compliance-Dashboard/
  - /articles/new-expensify/insights/View-the-Violations-by-submitter-report
  - /articles/new-expensify/insights/View-the-Violations-by-submitter-report/
---

# Explore Compliance Insight

Compliance insights show where expense policy violations occur. Use them to identify recurring violations and review patterns across submitters and approvers.

## Who can see Compliance insights

Workspace admins and auditors can view compliance data for Control workspaces they manage or audit. Being an approver alone doesn't provide access.

Collect workspaces show an upgrade prompt instead of compliance visualizations. If you manage workspaces on different plans, select an eligible Control workspace to review its data.

## How to open Compliance insights

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Compliance**.
2. Adjust **Date**, **Workspace**, and **Compare** to choose the data and comparison to review.

Compliance insights use violations recorded when expenses were submitted or approved. The date range follows those submission or approval dates, not the expenses' transaction dates. These insights aren't limited to violations that remain unresolved today.

[Learn how to use Insights filters](/articles/new-expensify/insights/How-to-Use-Insights#how-to-filter-insights).

## What Violations over time shows

**Violations over time** shows how the number of expenses with violations changes over time. Its headline separately shows the number of violations and the number of affected expenses. One expense can have multiple violation types, so these totals can differ.

Use **Compare** to review changes against the **Previous period** or **Average**. Read the visualization's key to identify the comparison shown.

## What Violations by submitter shows

**Violations by submitter** shows up to five individuals with the most expenses that had violations recorded at submission. It requires an eligible workspace with at least two members.

## What Violations by approver shows

**Violations by approver** shows up to five individuals with the most expenses that had violations recorded at approval. It requires an eligible workspace with at least two members and approvals enabled.

## What Top violations shows

**Top violations** ranks violation types by how often they occur. The table includes their share, affected expense count, and amount.

An expense with multiple violation types can contribute to more than one row. Violation counts and affected expense counts therefore aren't interchangeable. Amounts provide additional context; the ranking is based on counts, not spending amounts.

## How to switch between submission and approval violations

On **Violations over time** or **Top violations**:

1. Select **More (⋮)** on the visualization.
2. Select **Violations by**.
3. Choose **Submitters** or **Approvers**, then select **Apply**.
4. Review the selection beneath the visualization's title.

Each visualization has its own selection. This doesn't change the fixed **Violations by submitter** and **Violations by approver** visualizations or the AI insight cards.

## How to investigate Compliance expenses

Select a data point or table row to open **Details**, then review **Flagged expenses**. Select an expense to investigate it, or **View all** when available to open the matching results in **Spend**.

To open a visualization's underlying results directly, select **More (⋮) > View on Spend**. To download a loaded visualization's data, select **More (⋮) > Download CSV**.

## How to use Compliance AI insight cards and Explain

Compliance AI insight cards highlight changes in recorded violations and concentrations by violation type, submitter, or approver. Rules detect findings in your own data; AI writes their summaries. A pattern doesn't prove its cause.

1. In **Insights > Compliance**, review the cards above the visualizations. On mobile, swipe across the row to see more cards.
2. Select **Explain** on a card, or the **Explain** icon on a visualization, to discuss it with Concierge.
3. Review the automatically sent question and ask follow-up questions.

Cards need about a month of relevant, accessible expense history with recorded submission or approval violations, plus a qualifying pattern. Enough history doesn't guarantee a card. Cards may load after the visualizations.

Cards can use both submission and approval data, independently of a visualization's **Violations by** selection. Explain on an individual visualization includes its selected or fixed violation stage, as well as date, workspace, and group currency. **Compare** and **Group by** aren't passed as separate settings; mention them in your question when relevant.

On wide web layouts, Explain opens a Concierge side panel. On mobile, it opens a full-screen conversation.

# FAQ

## Why can't I see Compliance insights?

Check that you're a workspace admin or auditor. Compliance visualizations require an eligible Control workspace in the selected scope; Collect workspaces show an upgrade prompt. Member visualizations also depend on workspace membership and approval settings.

If a visualization is empty, check your date range and workspace selection. There must be recorded submission or approval violations matching those filters.

## Where did the Violations by submitter report on Spend go?

Violation insights moved to **Insights > Compliance**. Use **Violations by submitter** there, or open its underlying results in **Spend**.
