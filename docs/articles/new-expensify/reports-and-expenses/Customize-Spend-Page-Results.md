---
title: Customize Spend Page Results
description: Choose columns, sort, group, and chart your expenses and reports on the Spend page using the Display menu in New Expensify.
keywords: [New Expensify, Display menu, Edit columns, customize columns, add columns, reorder columns, hide column, pin column, resize column, Reset columns, Sort by, Sort order, sort by amount, Group by, group expenses, Group currency, View, bar chart, line chart, pie chart, Limit results, Spend page columns, negative amount sorting]
internalScope: Audience is all members. Covers the Display menu on the Spend page (Sort by, Group by, Group currency, View, Limit results, Edit columns), column header options, and how sorting treats negative amounts. Does not cover filtering results, search operator syntax, saved searches, or exporting results.
contentType: task
platform: new-expensify
---

# Customize Spend Page Results

Use the **Display** menu on the **Spend** page to control how your expenses and reports are shown: which columns appear, how results are sorted, whether expenses are grouped, and whether grouped results show as a table or a chart.

What you choose here also shapes what **Current view** exports, and it's saved along with a search when you save it.

---

## How to choose which columns appear

1. In the navigation tabs on the left, select **Spend > Expenses** or **Spend > Reports**.
2. Select **Display**, then select **Edit columns**.
3. Select the checkbox next to each column you want to show, and clear the ones you want to hide. Use the search field to find a column.
4. Drag columns to change their order.
5. Select **Save**.

To go back to the default columns, select **Reset columns**.

Available columns include **Date**, **Merchant**, **Category**, **Tag**, **Total**, **Workspace**, **Submitted**, **Paid**, **Paid by**, **Paid status**, **MCC**, **Tax code**, **Category GL code**, **Tag GL code**, **Custom field 1**, **Custom field 2**, and **Converted amount**. The full list depends on whether you're viewing expenses or reports.

Choosing columns is only available on web. It isn't available on mobile.

---

## How to sort, pin, hide, or resize a column

On web, in a wide browser window, select a column header to open its menu. From there you can:

- Sort the column with **Sort ascending** or **Sort descending**
- Keep the column in view while you scroll with **Pin left** or **Pin right**
- Remove the column with **Hide column**
- Restore default widths with **Reset column sizes**

To change a column's width, drag the right edge of its header.

---

## How to sort results

On web or mobile:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses** or **Spend > Reports**.
2. Select **Display**, then select **Sort by**.
3. Choose the column to sort by and the sort order, **Ascending** or **Descending**.
4. Select **Apply**.

The **Amount** column sorts by signed value. Credits and refunds are negative, so they sort below every positive amount when sorting from largest to smallest. A -$4,000 credit sorts below a $10 expense.

---

## How to group expenses

Grouping combines expenses into rows, such as one row per category, each with a count and a total.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses**.
2. Select **Display**, then select **Group by**.
3. Choose a grouping, such as **Category**, **Merchant**, **Tag**, **Card**, **From**, **Approver**, **Month**, or **Week**.
4. Select **Apply**.

Select a group to expand it and see its expenses. When results are grouped, the **Amount** column reads **Total**.

To show every group total in one currency, set **Group currency**. This option appears after you group results.

---

## How to show grouped results as a chart

1. Group your expenses as described above.
2. Select **Display**, then select **View**.
3. Choose **Table**, **Bar**, **Line**, or **Pie**.
4. Select **Apply**.

**View** is only available for grouped expense results.

---

## How to limit the number of results

To show only the first set of results, such as your top 10 categories, select **Display**, select **Limit results**, enter a number, then select **Apply**. **Limit results** is available for expenses.

---

## How to reset display options

Select **Display**, then select **Reset** to go back to the default sort, grouping, view, and limit. **Reset** only appears after you change a display option.

---

## Related articles

- [Search expenses and reports with filters](/articles/new-expensify/reports-and-expenses/Search-Expenses-and-Reports-with-Filters)
- [Save and share searches](/articles/new-expensify/reports-and-expenses/Save-and-Share-Searches)
- [Use search operators to filter and analyze](/articles/new-expensify/reports-and-expenses/Use-Search-Operators-to-Filter-and-Analyze)

---

# FAQ

## Why can't I change columns on mobile?

The mobile app shows results in a simpler layout without columns. Change columns on web.

## Why don't I see Group by when viewing reports?

**Group by**, **View**, and **Limit results** are only available when you're viewing expenses.
