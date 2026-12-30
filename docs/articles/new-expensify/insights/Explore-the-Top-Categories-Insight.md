---
title: Explore the Top Categories and Tags Insights
description: Understand spending by category or tag, select a tag level, and use AI insight cards and Explain to explore spending patterns.
keywords: [Top categories, Top tags, category spending, spend by tag, projects, departments, tag level, Insights, donut chart, AI insight cards, Explain]
internalScope: Audience is members who can access Insights on workspaces with categories or tags enabled. Covers category and tag rankings, visibility, tag-level selection, underlying expenses, and relevant AI insight cards and Explain. Does not cover setting up categories or tags, or detailed shared filtering instructions.
contentType: topic
platform: new-expensify
order: 6
---

# Explore the Top Categories and Tags Insights

**Top categories** and **Top tags** show which expense categories and tags account for the highest total spending across expenses you have permission to view. Tags can represent projects, departments, or other workspace tracking needs.

You can use **Top categories** to:

- Identify which expense types account for the most spending.
- Compare spending across categories such as Travel, Meals, or Office Supplies.
- Monitor spending patterns by category.
- Identify areas where you may need to adjust budgets.

---

## What Top categories shows

**Top categories** highlights the five expense categories with the highest total spending, ranked from highest to lowest.

Each category is represented by a slice of a donut chart, making it easy to compare its share of spending. The table below the chart shows:

- **Number of expenses:** How many expenses contribute to the category's total.
- **Total spend:** The combined amount of expenses in that category.
- **Percentage of total spend:** The category's share of overall spending.

This makes it easier to understand which expense types account for the largest portion of spending.

![Insights with Top categories highlighted]({{site.url}}/assets/images/insights-top-categories.png){:width="100%"}

---

## What Top tags shows

**Top tags** groups expenses by tag and ranks the five tags with the highest total spend. Each slice of the donut visualization represents a tag. The table shows spending amounts and comparison changes when applicable.

If multiple tag levels are available, the selector on the visualization lets you choose which level to analyze. It uses the configured level name when possible, or **Tag level** followed by a number when names differ across workspaces.

## Who can see Top categories and Top tags

**Top categories** only appears if a workspace you can access has categories enabled.

**Top tags** only appears if a workspace you can access has tags enabled. Both insights respect your expense access; enabling tags doesn't give access to other members' expenses.

The expenses included depend on your permissions:

- **Workspace admins and auditors** can see expenses across their workspace.
- **Approvers** can see expenses submitted to them.
- **Members** can see their own expenses.

If categories aren't enabled, a workspace admin can [learn how to create expense categories](/articles/new-expensify/workspaces/Create-expense-categories).

[Learn who can see insights](/articles/new-expensify/insights/Learn-About-Insights#who-can-see-insights).

---

## How Top categories and Top tags are calculated

**Top categories** groups expenses by category and ranks categories from highest to lowest total spend.

**Top tags** groups expenses by the selected tag level and ranks tags from highest to lowest total spend. With **Compare > Average**, each tag is compared with its own average across the comparison periods, not with an average across all tags.

Results include expenses within the selected date range that you have permission to view. Amounts are converted to the selected **Group currency**.

The **Date**, **Compare**, **Workspace**, and **Group currency** filters apply across the Spend insights.

[Learn how to filter insights](/articles/new-expensify/insights/How-to-Use-Insights#how-to-filter-insights).

---

## How to explore Top categories and Top tags

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Spend**.
2. Find **Top categories** or **Top tags**.
3. On **Top tags**, select the tag-level selector if available, choose a level, then select **Apply**.
4. Review the highest-spending categories or tags for your selected period.

To see spending beyond the five displayed results, select **More (⋮) > View on Spend** on the relevant visualization.

Select a slice or table row to open the details panel for that category or tag. Review the matching expenses, or select **View all** when available to open the results in **Spend**.

[Learn how to explore expenses from an insight](/articles/new-expensify/insights/How-to-Use-Insights#how-to-explore-expenses-from-an-insight).

---

## What Spend AI insight cards show

Spend AI insight cards can highlight spikes, trends, and unusual changes over time. Rules identify patterns in your expense data, and AI summarizes them. 

Cards appear above the visualizations and may take longer to load. On mobile, swipe across the cards to see more. A card appears when there’s about a month of relevant expense history you can access and the data contains a qualifying pattern in recorded submission or approval violations.

Cards appear above the visualizations and may take longer to load. On mobile, swipe across the cards to see more. A card appears when there's about a month of relevant expense history you can access and the data contains a qualifying spending pattern.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights > Spend**.
2. Review the cards above the visualizations. On mobile, swipe across the row to see more cards.
3. Select **Explain** on a card or the **Explain** icon on the **Top categories** or **Top tags** visualization to discuss it with Concierge.

When you open **Explain** from a visualization, Concierge receives the selected insight, date range, workspace, and currency. Include the **Compare** or **Group by** selection in your question if it matters to what you’re asking. 

## Related articles

- [How to Use Insights](/articles/new-expensify/insights/How-to-Use-Insights)
- [Learn About Insights](/articles/new-expensify/insights/Learn-About-Insights)

# FAQ

## Can you export Top categories and Top tags?

On a loaded visualization, select **More (⋮) > Download CSV** to download its data. You can also export the underlying expenses from **Spend**.

[Learn how to export expenses](/articles/new-expensify/reports-and-expenses/Export-Expenses-and-Reports-to-a-Spreadsheet).

## What other insights are available?

Additional insights help you analyze spending from different perspectives:

- **Spend over time** shows how total expenses change over a date range.
- **Top spenders** shows which members have the highest total spending.
- **Top merchants** shows which merchants account for the most spending.

[Learn more about the available insights](/articles/new-expensify/insights/Learn-About-Insights#what-insights-are-available).

## Why can't I see Top categories?

**Top categories** only appears when at least one workspace you can access has categories enabled.

If the insight isn't available, check whether categories are enabled for your workspace. A workspace admin can [create expense categories](/articles/new-expensify/workspaces/Create-expense-categories).

## Why can't I see Top tags?

Check that at least one workspace in scope has tags enabled and that you have matching expenses to view. The tag-level selector appears only when multiple levels are available.

## Why is an expense missing from Top categories?

An expense might not appear if:

- You don't have permission to view it.
- It falls outside the selected date range.
- Its category isn't among the five highest-spending categories shown in the visualization.

To explore spending beyond the top five categories, select **More (⋮)**, then **View on Spend**.
