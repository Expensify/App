---
title: Explore Efficiency Insights
description: See how long expense reports take to be submitted, approved, and paid, and explore workflow patterns with AI insight cards and Concierge.
keywords: [Efficiency insights, Workflow efficiency, Average processing time, Time to submit, Time to approve, Time to pay, Slowest, Fastest, report processing time, AI insight cards, Explain]
internalScope: Audience is workspace admins and auditors. Covers interpreting Efficiency visualizations, report timing calculations, and Efficiency AI insight cards and Explain. Does not cover configuring workflows or searching individual reports.
contentType: topic
platform: new-expensify
order: 8
---

# Explore Efficiency Insights

Efficiency insights show how long expense reports take to move through submission, approval, and payment. Use them to compare processing times and see where reports take the longest to move forward.

## Who can see Efficiency insights

Workspace admins and auditors can view Efficiency insights for workspaces they manage or audit. 

The settings of the workspace selected in the **Workspace** filter determine which visualizations appear.

 - **Average processing time** and **Time to approve** require **Approvals** to be enabled.
 - **Time to pay** requires **Payments** to be enabled.

## How to find Efficiency insights

In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Efficiency**.

You can filter Efficiency insights by date range, comparison, workspace, and currency. The chart legend shows which comparison you’re viewing.

[Learn how to filter Insights](/articles/new-expensify/insights/How-to-Use-Insights#how-to-filter-insights).

## What Workflow efficiency shows

**Workflow efficiency** shows how average processing times change across the selected date range. Each stacked bar shows the stage averages for a time group. For example, when you choose Week, each bar shows that week’s averages. Available groupings depend on the selected date range.

The chart measures three stages:

- **Submitted** measures the time from report creation to submission.
- **Approved** measures the time from submission to approval.
- **Paid** measures the time from approval until Expensify records a reimbursement or someone manually marks the report as paid.

A report contributes to a stage's average once that stage is complete and its duration can be measured.

## What Average processing time shows

**Average processing time** shows the average duration of each stage across reports in the selected date range and workspace. Each average can include a different set of reports. For example, a submitted and approved report contributes to the **Submitted** and **Approved** averages while it’s awaiting payment. Read each average on its own to see how long that stage typically takes.

## What Time to submit shows

**Time to submit** defaults to showing the five submitters with the longest average time from report creation to submission.

For **Time to submit**, **Time to approve**, and **Time to pay**:

1. Choose **Slowest** or **Fastest**.
2. Select **Apply** to change which members appear.

Each visualization remembers your choice. With five or fewer ranked members, the selector is hidden and everyone appears slowest first.

## What Time to approve shows

**Time to approve** defaults to showing the five approvers who took the longest, on average, to act on reports submitted or forwarded to them for approval.

When a report has multiple approvers, the visualization measures each completed approval step separately. Each step starts when the report is submitted or forwarded to that approver and ends when they complete their step.

## What Time to pay shows

**Time to pay** defaults to showing the five payers who took the longest to pay approved reports. It measures when a report was reimbursed or manually marked as paid in Expensify, not bank settlement time.

## How to use Efficiency AI insight cards

AI insight cards highlight when report processing is faster or slower than usual and how processing times are changing. Rules identify patterns in your report data, and AI summarizes them. 

Cards appear above the visualizations and may take longer to load. 

## How to ask Concierge about Efficiency insights

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Efficiency**.
2. Review the cards above the visualizations. On mobile, swipe across the row to see more cards.
3. Select **Explain** on a card or the **Explain** icon on a visualization to discuss it with Concierge.

When you open **Explain** from a visualization, Concierge receives the selected insight, date range, workspace, and currency. Include the **Compare** or **Group by** selection in your question if it matters to what you’re asking. 

## How to export Efficiency visualization data

Once a visualization loads, select **More (⋮) > Download CSV** to export its data. 

# FAQ

## Why is an Efficiency stage empty?

There may be no reports created in the selected date range with a completed, measurable action for that stage. Check whether approvals or payments are enabled for the workspace, depending on the stage, or try a wider date range.

## Why don't I see Efficiency AI insight cards?

Choose a date range that ends before today in UTC and includes enough comparable report history. A card appears when the data contains a qualifying pattern. If the visualizations just loaded, give the cards time to load.
