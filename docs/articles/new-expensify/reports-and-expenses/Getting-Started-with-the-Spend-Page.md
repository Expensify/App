---
title: Getting Started with the Spend Page
description: Learn what the Spend page in New Expensify shows, how its Total spend footer works, and how to select expenses and reports in bulk.
keywords: [New Expensify, Spend page, Spend tab, Expenses, Reports, search shortcuts, Saved, bulk actions, selection bar, total spend, total spend currency, change currency, currency converter, multi-currency total, Count, Total, Reimbursable, Non-reimbursable, Billable, Non-billable, credit, refund, total spend negative, shift click, select range of expenses, shift+click, select a range, select multiple expenses at once, Select all, Select all on this page, where did Insights go]
internalScope: Audience is all members. Covers what the Spend page shows, the Total spend footer and changing its currency, and selecting items in bulk, including ranges with Shift. Does not cover filtering, display options, saved searches, exporting, downloading, or report previews in chat.
contentType: topic
platform: new-expensify
---

# Getting Started with the Spend Page

The **Spend** page is where you see and work with your expenses and reports in bulk. It lists everything you have permission to see, lets you narrow it down with filters, and lets you select many items at once to submit, approve, pay, export, or download them.

---

## What the Spend page shows

The **Spend** navigation menu includes:

- **Expenses** and **Reports**, which list your expenses and expense reports
- Search shortcuts such as **Drafts**, **Needs approval**, and **Ready to pay**, which show only the reports that need your action. [Learn how to use search shortcuts](/articles/new-expensify/reports-and-expenses/Use-Search-Shortcuts)
- **Accounting** shortcuts for workspace admins and auditors. [Learn how to use accounting search shortcuts](/articles/new-expensify/reports-and-expenses/Accounting-Search-Shortcuts)
- **Saved**, with any searches you've saved. [Learn how to save and share searches](/articles/new-expensify/reports-and-expenses/Save-and-Share-Searches)

Use **Filters** to narrow the list and **Display** to choose columns, sorting, and grouping. [Learn how to search expenses and reports with filters](/articles/new-expensify/reports-and-expenses/Search-Expenses-and-Reports-with-Filters) and [how to customize Spend page results](/articles/new-expensify/reports-and-expenses/Customize-Spend-Page-Results).

---

## What the Total spend footer shows

The footer at the bottom of the **Spend** page shows the **Total spend** for what you're viewing. With nothing selected, it covers the whole search result. When you select rows, it covers just your selection and also shows how many expenses you selected.

To change what the footer shows, select it. Select **Count** to count **Expenses** or **Reports**. Select **Total** to total **Reimbursable**, **Non-reimbursable**, **Billable**, or **Non-billable** spend.

Credits and refunds are negative amounts, so they reduce the **Total spend** instead of adding to it. If you select a $100 expense and a -$100 credit, the **Total spend** reads $0.00.

---

## How the Total spend currency works

The total is shown in your default currency. When your expenses are in different currencies, you can convert the total to one currency to see their combined value: select the **Total spend** amount, select **Currency**, choose a currency, then select **Apply**. Select **Reset** in the currency picker to go back to your default currency.

Conversion covers whatever the footer is totaling: the whole search result when nothing is selected, the expenses or reports you selected (including ones on later pages), or the groups you selected in grouped results.

The currency picker can't be opened while you're offline or while the totals are still loading.

---

## How selecting items in bulk works

Select the checkbox next to each expense or report to act on several at once. The selection bar shows the actions available for everything you selected, such as **Export**, **Download receipts**, **Approve**, or **Pay**.

When your results don't all fit on the page, the checkbox at the top of the list offers **Select all on this page** or **Select all**. **Select all** includes every item that matches your current search and filters, not just the ones loaded on the page.

On mobile, press and hold an item, select **Select**, then select the other items. Select **[number] selected** to see the available actions.

<a id="how-to-select-a-range-of-expenses-with-shiftclick-on-the-spend-page"></a>

## How selecting a range with Shift works

On web, select the checkbox next to the first item, then hold **Shift** and select the checkbox next to the last item. Everything between the two is selected. To adjust the range, hold **Shift** and select a different checkbox.

- Group header checkboxes and the **Select all** checkbox work as usual while you hold **Shift**. They don't select a range.
- After you select a group's header checkbox, hold **Shift** and select an expense in that group to keep only the expenses from the top of the group down to that one.
- After you select **Select all on this page**, hold **Shift** and select a row to keep only the rows from the top of the list down to that one. Collapsed groups stay selected.
- After you choose **Select all** from the menu, holding **Shift** doesn't narrow the selection.
- In grouped results, a range only includes expenses in expanded groups.
- In **Reports**, a range selects whole reports. To select a range of expenses inside a report, open the report.
- Items that can't be selected, such as expenses being deleted, are skipped.

Selecting a range with **Shift** is only available on web. It isn't available on mobile.

---

## Related articles

- [Search expenses and reports with filters](/articles/new-expensify/reports-and-expenses/Search-Expenses-and-Reports-with-Filters)
- [Customize Spend page results](/articles/new-expensify/reports-and-expenses/Customize-Spend-Page-Results)
- [Export expenses and reports to a spreadsheet](/articles/new-expensify/reports-and-expenses/Export-Expenses-and-Reports-to-a-Spreadsheet)

---

# FAQ

## Where did the Insights on the Spend page go?

The **Spend over time**, **Top categories**, **Top merchants**, and **Top spenders** charts moved to the **Insights** page. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights** to see them. [Learn about Insights](/articles/new-expensify/insights/Learn-About-Insights).

Violation insights moved to **Insights > Compliance**, available to workspace admins and auditors on Control workspaces. [Learn how to view compliance insights](/articles/new-expensify/insights/Explore-Compliance-Insight).

## Why can't I change the total spend currency?

The currency picker is only disabled while you're offline or while the totals are still loading, because converting the total needs a refresh from Expensify. Reconnect or wait for the totals to load.
