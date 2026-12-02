---
title: How to Use Insights
description: Learn how to switch Insights dashboards, filter and compare data, investigate expenses, and ask Concierge about findings.
keywords: [Insights, how to use Insights, filter Insights, customize Insights, spending analysis, change chart view, view expenses, export Insight data, save custom search, spending reports]
internalScope: Audience is members who can access Insights. Covers how to access and interact with Insights, adjust shared filters, explore underlying expenses, and use related reporting capabilities. Does not cover individual insight calculations, detailed search operators, or step-by-step export and saved-search workflows.
contentType: topic
platform: new-expensify
order: 2
---

# How to Use Insights

Insights help you analyze spending, policy violations, and report processing times. You can adjust which data is included, compare trends, and discuss findings with Concierge.

For an introduction to the available insights and what they show, see [Learn About Insights](/articles/new-expensify/insights/Learn-About-Insights).

## Where to find Insights


Insights displays spending visualizations based on your permissions and workspace configuration.

In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights**.

Select **Spend**, **Compliance**, or **Efficiency** to switch dashboards. Compliance and Efficiency require workspace admin or auditor access. Compliance charts require a Control workspace; Collect workspaces show an upgrade prompt.

## How to filter insights

You can adjust the data shown across **Insights** using these shared filters:

- **Date:** Choose the period you want to analyze.
- **Compare:** Compare with the **Previous period** or **Average**, or select **None** to turn comparison off.
- **Workspace:** Choose which workspaces to include.
- **Group currency:** Choose the currency for monetary values. This doesn't change Compliance counts or Efficiency durations.

These filters apply to the selected dashboard. Each dashboard remembers its own selections. Read the chart key to identify which comparison or average is shown; the calculation varies by chart.

The date range uses expense dates on Spend, submission or approval dates on Compliance, and report creation dates on Efficiency.

![Insights page with Date, Workspace, and Group currency filters highlighted]({{site.url}}/assets/images/insights-filters.png){:width="100%"}

## How to explore expenses from an insight

Insights summarize spending data, while **Spend** lets you review individual expenses and analyze spending in more detail.

On Spend and Compliance, select a data point or table row to open **Details**. Compliance lists **Flagged expenses**. Select an expense to investigate it, or **View all** when available to open the matching results in **Spend**.

To explore the expenses behind an insight, select **More (⋮)** on the visualization, then select **View on Spend**. This opens the related results in **Spend**, where you can review individual expenses, apply additional filters, and use grouping options to analyze spending from different perspectives.

Efficiency charts don't open **Details** or offer **View on Spend** because they summarize report workflow durations.

[Learn how to use search operators to analyze spend](/articles/new-expensify/reports-and-expenses/Using-search-operators).

## How to ask Concierge about an insight

On any dashboard, select **Explain** on a card, or the **Explain** icon on a chart, to start a Concierge conversation about it. Your selected dashboard, date, workspace, and group currency are included as context.

[Learn how to use AI insight cards and Explain](/articles/new-expensify/insights/Use-AI-Insight-Cards-and-Explain).

## How to change how insight data is displayed

Each insight uses a predefined visualization. For Spend and Compliance insights, you can explore the underlying expense data in a different format in **Spend**, where you can switch between bar, line, pie, and table views.

The available views are: 

- **Bar chart:** Helpful for comparing spending amounts across members, merchants, or categories.
- **Line chart:** Helpful for identifying changes and trends over time.
- **Pie chart:** Helpful for understanding how spending is distributed across groups.
- **Table:** Helpful for reviewing grouped spending data across rows and columns.

To display the expense data in a different view: 

1. On the insight, select **More (⋮) > View on Spend**.
2. Select **Display > View**.
3. Choose the view you want, then select **Apply**.

![Insight with View on Spend highlighted]({{site.url}}/assets/images/insight-view-on-spend.png){:width="100%"}

## How to save a customized search from an insight

If you regularly review the same spending data, you can save a customized search in **Spend**. Saved searches let you return to a particular combination of filters and grouping options without rebuilding the search each time.

You can start with an insight, open its results in **Spend**, and customize the search to match your reporting needs.

[Learn how to create a saved search](/articles/new-expensify/reports-and-expenses/Using-Reports-in-New-Expensify).

## How to export insight data

In **Insights**, select **Export** to export the current dashboard as a PNG image. On web, the image downloads; on mobile, you can save or share it.

To download a loaded chart's data on any dashboard, select **More (⋮) > Download CSV** on that chart.

To export the underlying expenses, open the related results in **Spend** and select the individual expenses you want to export. This lets you download expense-level data for additional analysis or reporting outside Expensify.

[Learn how to export expenses](/articles/new-expensify/reports-and-expenses/How-to-Export-Expenses).

## Related articles

- [Explore the Spend Over Time Insight](/articles/new-expensify/insights/explore-the-spend-over-time-insight)
- [Explore the Top Spenders Insight](/articles/new-expensify/insights/explore-the-top-spenders-insight)
- [Explore the Top Merchants Insight](/articles/new-expensify/insights/explore-the-top-merchants-insight)
- [Explore the Top Categories Insight](/articles/new-expensify/insights/explore-the-top-categories-insight)

# FAQ

## Why are my Insights charts empty or missing AI insight cards?

Charts need matching data and the appropriate workspace permissions and settings. If they're empty, try a wider **Date** range and check the selected **Workspace**. Efficiency stages need completed, measurable report actions.

Spend and Compliance AI insight cards need about a month of relevant, accessible expense history. Efficiency cards need enough comparable report-workflow history instead. All cards require a pattern that meets the detection rules; enough history doesn't guarantee a card. Charts can appear without AI cards.
