---
title: Explore the Spend Over Time Insight
description: Learn what the Spend over time insight shows, how spending trends are calculated, and how to group expenses by different time periods.
keywords: [Spend over time, spending trends, spending over time, expense trends, spending chart, monthly spending, daily spending, weekly spending, quarterly spending, yearly spending, running total, cumulative spending, Group by, Insights, spending analysis]
internalScope: Audience is members who can access Insights. Covers Spend over time calculations, time grouping, underlying expenses, and relevant AI insight cards and Explain. Does not cover detailed shared filtering instructions, expense exports, or other insights.
contentType: topic
platform: new-expensify
order: 3
---

# Explore the Spend Over Time Insight

**Spend over time** shows how total expenses change over a selected date range, helping you identify spending trends, increases, and decreases.

You can use **Spend over time** to:

- Monitor overall spending trends.
- Identify unusual increases or decreases in spending.
- Compare spending across days, weeks, months, quarters, or years.
- Spot recurring or seasonal spending patterns.
- Support budgeting and forecasting decisions.

---

## What Spend over time shows

**Spend over time** displays spending trends as a line chart, making it easy to see how spending changes throughout the selected date range.

Each point on the chart represents a time period. You can view:

- **Total spend:** The combined amount of expenses during that period.
- **Percentage of total spend:** The period's share of overall spending.
- **Number of expenses:** How many expenses contribute to the total.

This makes it easier to identify periods with unusually high or low spending and compare spending patterns over time.

![Spend over time insight showing monthly spending trends]({{site.url}}/assets/images/insights-spend-over-time.png){:width="100%"}

---

## Who can see Spend over time

**Spend over time** is available to all members. 

The expenses included depend on your permissions:

- **Workspace admins and auditors** can see expenses across their workspace.
- **Approvers** can see expenses submitted to them.
- **Members** can see their own expenses.

You won't see expenses you don't have permission to access.

[Learn who can see insights](/articles/new-expensify/insights/Learn-About-Insights#who-can-see-insights).

---

## How Spend over time is calculated

**Spend over time** groups expenses by time period and calculates the total spending for each period.

Results include expenses within the selected date range that you have permission to view. Amounts are displayed using the selected **Group currency**.

**Spend over time** includes a **Group by** option that lets you change how expenses are grouped along the timeline.

The available options are:

- **Day:** View daily spending changes.
- **Week:** Compare spending across weeks.
- **Month:** Track monthly spending trends.
- **Quarter:** Compare spending across quarters.
- **Year:** Review annual spending trends.
- **Running total:** Track cumulative spending from the start of the date range.

**Month** is selected by default.

To change the grouping:

1. On the **Spend over time** visualization, select **Group by**.
2. Choose **Day**, **Week**, **Month**, **Quarter**, **Year**, or **Running total**.
3. Select **Apply**.

The chart updates to show spending grouped by your selected time period.

The **Date**, **Workspace**, and **Group currency** filters are shared across all insights, allowing you to adjust which data appears.

[Learn how to filter insights](/articles/new-expensify/insights/How-to-Use-Insights#how-to-filter-insights).

---

## How to explore Spend over time

**Spend over time** displays spending across the selected date range, grouped by your chosen time period.

To explore the underlying expenses, select **More (⋮)** on the visualization, then select **View on Spend**. This opens the related results in **Spend**, where you can review individual expenses and analyze spending in more detail.

Select a data point to open **Details** for that period. Review its expenses, or select **View all** when available to open matching results in **Spend**.

[Learn how to explore expenses from an insight](/articles/new-expensify/insights/How-to-Use-Insights#how-to-explore-expenses-from-an-insight).

---

## What Spend AI insight cards show

Spend AI insight cards can highlight spikes, trends, and unusual changes over time. Rules identify patterns in your expense data, and AI summarizes them. 

Cards appear above the visualizations and may take longer to load. On mobile, swipe across the cards to see more. A card appears when there’s about a month of relevant expense history you can access and the data contains a qualifying pattern in recorded submission or approval violations.

## How to ask Concierge about Spend over time

1. In the navigation tabs (on the left on web, on the bottom on mobile), seelct **Insights > Spend**.
2. Review the cards above the visualizations. On mobile, swipe across the row to see more cards.
3. Select **Explain** on a card or the **Explain** icon on the **Spend over time** visualization to discuss it with Concierge.

When you open **Explain** from a visualization, Concierge receives the selected insight, date range, workspace, and currency. Include the **Compare** or **Group by** selection in your question if it matters to what you’re asking. 

## Related articles

- [How to Use Insights](/articles/new-expensify/insights/How-to-Use-Insights)
- [Learn About Insights](/articles/new-expensify/insights/Learn-About-Insights)

# FAQ

## Can you export Spend over time?

In **Insights**, select **Export** to export the current set of visualizations, including **Spend over time**, as a PNG image. For a loaded visualization's data, select **More (⋮) > Download CSV**. To export the underlying expenses instead, use **Spend**.

[Learn how to export expenses](/articles/new-expensify/reports-and-expenses/How-to-Export-Expenses).

## What other insights are available?

Additional insights help you analyze spending from different perspectives:

- **Top spenders** shows which members have the highest total spending.
- **Top merchants** shows which merchants account for the most spending.
- **Top categories** shows which expense categories account for the most spending.

[Learn more about the available insights](/articles/new-expensify/insights/Learn-About-Insights#what-insights-are-available).

## Why is an expense missing from Spend over time?

An expense might not appear if:

- You don't have permission to view it.
- It falls outside the selected date range.
- It belongs to a workspace excluded by the **Workspace** filter.

To review the underlying expenses and apply additional filters, select **More (⋮)**, then **View on Spend**.
