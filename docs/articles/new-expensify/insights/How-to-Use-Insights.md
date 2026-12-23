---
title: How to Use Insights
description: Learn how to select, filter, compare, and export Insights visualizations and investigate underlying expenses.
keywords: [Insights, how to use Insights, filter Insights, customize Insights, spending analysis, change chart view, view expenses, export Insight data, save custom search, spending reports]
internalScope: Audience is members who can access Insights. Covers how to access and interact with Insights, adjust shared filters, explore underlying expenses, and use related reporting capabilities. Does not cover individual insight calculations, detailed search operators, or step-by-step export and saved-search workflows.
contentType: topic
platform: new-expensify
order: 2
---

# How to Use Insights

Insights help you analyze spending, policy violations, and report processing times. Adjust which data is included, compare trends, and discuss findings with Concierge.

For an introduction to the available insights and what they show, see [Learn About Insights](/articles/new-expensify/insights/Learn-About-Insights).

## Where to find Insights


Insights displays spending visualizations based on your permissions and workspace configuration.

In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights**.

Select **Spend**, **Compliance**, or **Efficiency**. Compliance and Efficiency insights require workspace admin or auditor access; Compliance visualizations also require a Control workspace. 

## How to filter insights

You can adjust the data shown across **Insights** using these shared filters:

- **Date:** Choose the period you want to analyze.
- **Compare:** Compare with the **Previous period** or **Average**, or select **None** to turn comparison off.
- **Workspace:** Choose which workspaces to include.
- **Group currency:** Choose the currency for monetary values. This doesn't change violation counts or workflow durations.

Filters apply across the selected Spend, Compliance, or Efficiency visualizations, and each selection is remembered separately. Read the visualization's key to identify the comparison or average shown; the calculation varies by insight.

Spend uses expense dates, Compliance uses submission or approval dates, and Efficiency uses report creation dates.

To exclude items from a ranking visualization:

1. On the visualization, select **More (⋮) > Exclude**.
2. Select the items to leave out.
3. Select **Apply**.

Exclusions apply only to that visualization; other visualizations aren't affected. **View on Spend** and **Download CSV** also leave out the excluded items.

![Insights page with Date, Workspace, and Group currency filters highlighted]({{site.url}}/assets/images/insights-filters.png){:width="100%"}

## How to explore expenses from an insight

Insights summarize spending data, while **Spend** lets you review individual expenses and analyze spending in more detail.

For Spend and Compliance insights, select a data point or table row to open the details panel. Compliance lists **Flagged expenses**. Select an expense to investigate it, or **View all** when available to open matching results in **Spend**.

To explore the expenses behind an insight, select **More (⋮)** on the visualization, then select **View on Spend**. This opens the related results in **Spend**, where you can review individual expenses, apply additional filters, and use grouping options to analyze spending from different perspectives.

Efficiency visualizations don't open a details panel or offer **View on Spend**.

[Learn how to use search operators to analyze spend](/articles/new-expensify/reports-and-expenses/Use-Search-Operators-to-Filter-and-Analyze).

## How to ask Concierge about an insight

Select **Explain** on an AI insight card, or the **Explain** icon on a visualization, to start a Concierge conversation. The relevant insight article explains its findings, history requirements, and explanation context.

## How to change how insight data is displayed

Each insight uses a predefined visualization. For Spend and Compliance insights, open the underlying expense data in **Spend** to switch between bar, line, pie, and table views.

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

[Learn how to create a saved search](/articles/new-expensify/reports-and-expenses/Save-and-Share-Searches).

## How to export insight data

In **Insights**, select **Export** to export the current set of visualizations as a PNG image. On web, the image downloads; on mobile, you can save or share it.

On web in a supported desktop browser, select **More (⋮) > Copy as image** on a loaded chart or table to copy it as a PNG image, then paste it into another app or document.

To download a loaded visualization's data, select **More (⋮) > Download CSV** on that visualization.

To export the underlying expenses, open the related results in **Spend** and select the individual expenses you want to export. This lets you download expense-level data for additional analysis or reporting outside Expensify.

[Learn how to export expenses](/articles/new-expensify/reports-and-expenses/Export-Expenses-and-Reports-to-a-Spreadsheet).

## Related articles

- [Explore the Spend Over Time Insight](/articles/new-expensify/insights/explore-the-spend-over-time-insight)
- [Explore the Top Spenders Insight](/articles/new-expensify/insights/explore-the-top-spenders-insight)
- [Explore the Top Merchants Insight](/articles/new-expensify/insights/explore-the-top-merchants-insight)
- [Explore the Top Categories and Tags Insights](/articles/new-expensify/insights/Explore-the-Top-Categories-Insight)
- [Explore Compliance Insights](/articles/new-expensify/insights/Explore-Compliance-Insight)
- [Explore Efficiency Insights](/articles/new-expensify/insights/Explore-Efficiency-Insights)

# FAQ

## Why are my Insights visualizations empty or missing AI insight cards?

Visualizations need matching data and the appropriate workspace permissions and settings. Try a wider **Date** range and check the selected **Workspace**. Efficiency stages need completed, measurable report actions.

AI cards also need sufficient relevant history and a pattern that meets the detection rules. They may load after the visualizations. Enough data for a visualization doesn't guarantee an AI card; each insight article explains its requirements.
