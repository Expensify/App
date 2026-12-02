---
title: Explore Efficiency Insights
description: Understand report submission, approval, and payment times with Efficiency insights, and use AI insight cards and Explain to explore workflow patterns.
keywords: [Efficiency insights, Workflow efficiency, Average processing time, Longest to submit, Slowest to approve, Most time to pay, report processing time, AI insight cards, Explain]
internalScope: Audience is workspace admins and auditors. Covers interpreting Efficiency visualizations, report timing calculations, and Efficiency AI insight cards and Explain. Does not cover configuring workflows or searching individual reports.
contentType: topic
platform: new-expensify
order: 8
redirect_from:
  - /articles/new-expensify/insights/View-the-Efficiency-Dashboard
  - /articles/new-expensify/insights/View-the-Efficiency-Dashboard/
---

# Explore Efficiency Insights

Efficiency insights show how long expense reports take to move through submission, approval, and payment. Use them to identify workflow delays and compare processing times.

## Who can see Efficiency insights

Workspace admins and auditors can view Efficiency insights for their workspaces on all workspace plans. Being an approver alone doesn't provide access.

Approval visualizations depend on approvals being enabled for a workspace in scope. **Most time to pay** depends on payments being enabled. You may not see every visualization for your workspace configuration.

## How to open Efficiency insights

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Efficiency**.
2. Adjust **Date** and **Workspace** to choose the reports to review.
3. Use **Compare** to compare with the **Previous period** or **Average**, and read the visualization's key to identify the comparison shown.

The date range selects reports by their creation date, not their expense dates or the dates they were submitted, approved, or paid. For example, a report created in October and paid in November contributes to the October creation-date group once its payment time is available.

[Learn how to use Insights filters](/articles/new-expensify/insights/How-to-Use-Insights#how-to-filter-insights).

## What Workflow efficiency shows

**Workflow efficiency** shows average time spent in each measured stage, grouped over time in a stacked bar visualization. In the **Week** view, each bar shows that week's averages so you can compare workflow speed across weeks. Available time groupings depend on the selected date range; the visualization isn't always grouped by week.

The stage labels represent these intervals:

- **Submitted:** Report creation to submission.
- **Approved:** Submission to approval.
- **Paid:** Approval to the recorded payment action, not the time until funds arrive in a bank account.

Only completed, measurable stages contribute to their averages. A report that hasn't been paid doesn't add a zero payment time.

## What Average processing time shows

**Average processing time** compares the average duration of the **Submitted**, **Approved**, and **Paid** stages across reports in the selected scope.

Each stage can include a different set of reports because not every report has completed every stage. Adding the stage averages isn't necessarily the average end-to-end time for one common set of reports.

## What Longest to submit shows

**Longest to submit** shows up to five individuals with the longest average time from report creation to submission. Use it to identify where reports take the most time to reach submission, rather than which individual has the single oldest report.

## What Slowest to approve shows

**Slowest to approve** shows up to five individuals with the longest average time to complete approval steps on submitted reports.

Each completed approval step is measured from the preceding workflow action, including steps that forward a report to another approver. A report with multiple approval steps can contribute more than once. This differs from the full submission-to-approval interval shown by the **Approved** stage.

## What Most time to pay shows

**Most time to pay** shows up to five individuals with the longest average time from approval to the recorded payment action on approved reports. It measures payment processing in Expensify, not bank settlement time.

## How to use Efficiency AI insight cards and Explain

Efficiency AI insight cards highlight faster or slower processing than historical averages, improving or worsening workflow times, and unusually fast or slow periods. Rules identify patterns in your report data, and the cards summarize those measured findings; they don't establish why a delay occurred.

1. In **Insights > Efficiency**, review the cards above the visualizations. On mobile, swipe across the row to see more cards.
2. Select **Explain** on a card, or the **Explain** icon on a visualization, to discuss the finding with Concierge.
3. Review the automatically sent question and ask follow-up questions.

Cards need sufficient comparable report-workflow history and a completed date range ending before today (UTC). They don't use a fixed one-month expense-history requirement. Enough history doesn't guarantee a card, and visualizations can appear without cards.

Explain includes the selected insight, date, workspace, and group currency as context. On wide web layouts, the conversation opens in a side panel; on mobile, it opens full-screen. **Compare** and **Group by** aren't passed as separate settings, so mention them in your question when relevant.

## How to export Efficiency visualization data

On a loaded visualization, select **More (⋮) > Download CSV** to download its data. Efficiency visualizations don't open individual reports, **Details**, or **View on Spend**.

# FAQ

## Why is an Efficiency stage empty?

There may be no completed, measurable actions for that stage among reports created in the selected date range. Check your workspace configuration and try a wider date range. A missing duration doesn't mean the stage took no time.

## Why don't I see Efficiency AI insight cards?

Select a completed period with enough comparable report activity. Cards also need a pattern that meets the detection rules and may still be loading. Seeing visualizations without cards doesn't mean report data is missing.
