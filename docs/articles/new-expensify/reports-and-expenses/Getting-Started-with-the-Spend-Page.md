---
title: Getting Started with the Spend Page
description: Learn how to search expenses and reports in New Expensify using keywords, filters, and Describe your search, then manage your results on the Spend page.
keywords: [New Expensify, Spend page, report preview, report table, filters, advanced filters, smart suggestions, expense management, add expenses, bulk actions, date range, search, expenses missing, Spend navigation, inline editing, edit expense inline, filter popover, apply filters, reset filters, total spend, total spend currency, change currency, currency converter, multi-currency total, sort by amount, Amount column, sort amount column, negative amount, credit, refund, negative expense sorting, selected total, total spend negative, shift click, select range of expenses, shift+click, select a range, select multiple expenses at once]
internalScope: Audience is all members. Covers general expense and report search on the Spend page, keyword search, Describe your search, applying and resetting filters, report previews, tables, and bulk actions. Links to dedicated missing-item troubleshooting and export guides. Does not cover receipt recovery, report access troubleshooting, or detailed export instructions.
---

# Getting Started with the Spend Page

The **Spend** page in New Expensify gives you a full list of your reports and related expenses. From the **Spend** page you can explore, filter, and export your expense data.

To find an expense or report, jump to [How to search expenses and reports](#how-to-search-expenses-and-reports).

---

<a id="report-previews"></a>

## How to use report previews

Report previews are summaries shown directly in your workspace chat in the **Inbox**. They let you quickly check a report’s status without opening it.

## Who can see report previews
- Visible to **all members** in the workspace chat.
- Only the **report creator** sees interactive options like **Add expense**.  
- **Workspace admins** can approve and pay reports, as well as reject and hold reports.

## What report previews show
- Report title and status (e.g., **Approved**, **Paid**)
- Up to 10 expense previews with:
  - Date and category
  - Merchant or description
  - Receipt thumbnail  
- Carousel navigation  
- **+X more** link if there are over 10 expenses  
- Action button: **Submit**, **Approve**, **Pay**, etc., depending on the role

## How report previews update

   - Updates in realtime as expenses are added.
  - If a report is deleted, the preview is removed.
  - Comments on a report create a **Comments** section within the preview, and the layout will adjust to include room for the discussion.

---

<a id="report-tables"></a>

## How to use report tables

The report table is the list view inside a report. It works like a built-in spreadsheet for all expenses on that report.

<a id="table-structure-and-fields"></a>

## What fields appear in the report table
Each row represents an expense and includes:
- Merchant name
- Date
- Amount
- Category
- Description
- Tags (if enabled)

## What you can do in the report table
- **Select an expense** to view or edit it in the right-hand panel  
- **Edit a cell directly:** Hover over **Date**, **Merchant**, **Description**, **Category**, **Tag**, or **Amount** and select the Edit icon to edit the value inline without opening the expense details.
- **Select multiple expenses** using checkboxes, then apply bulk actions such as:
   - **Move to report:** When you need to have multiple reports or need to break up expenses across multiple weeks or months.
  - **Download:** For exporting to a CSV file for analysis or to share with your accountant.
  - **Hold:** Use this when you need to temporarily pause the approval of an expense until all required information is provided.
  - **Delete:** To remove expenses from the expense report.

**Note:** The selection bar appears after you select at least one expense.

## How to move expenses between reports

**From the report table**

1. Select the expense(s) using checkboxes.
2. From the selection bar, select **More (⋮)**.
3. Select **Move to report**.
4. In the right-hand panel, select from the following options:
   - **Create report**
   - An existing draft or submitted report
   - **Remove from report**
5. The expenses are moved. A system message records the move when you move an expense into a submitted report or select **Remove from report**. Moving an expense into a draft report does not add a system message.

**From the expense details**

1. Select the expense to edit it in the right-hand panel.
2. Select **Move to report**.
3. In the right-hand panel, select from the following options:
   - **Create report**
   - An existing draft or submitted report
   - **Remove from report**
4. The expense is moved. A system message records the move when you move an expense into a submitted report or select **Remove from report**. Moving an expense into a draft report does not add a system message.

## How to add a new expense to the table
- The expense appears in the table.  
- Its row is briefly highlighted as new.  
- Once added, the **Submit** button appears in the header (replacing **Add expense**, which moves to the **More (⋮)** menu).

---

## How to change the currency of the total spend on the Spend page

The **Spend** page footer shows the **Total spend** for what you're viewing. When your expenses were created in different currencies, you can convert the **Total spend** to a single currency to see their combined value. Conversion works whether you've selected specific rows or nothing at all.

### What the total spend footer shows

- **Total spend:** the combined amount, shown with a currency code. With nothing selected, this covers the whole search result; when you select rows, it covers just your selection.
- **Expenses:** the number of expenses currently selected (shown when you've made a selection).

To change what the footer shows, select it. Select **Count** to choose **Expenses** or **Reports**. Select **Total** to choose **Reimbursable**, **Non-reimbursable**, **Billable**, or **Non-billable**.

Credits and refunds are negative amounts, so they reduce the **Total spend** instead of adding to it. If you select a $100 expense and a -$100 credit, the **Total spend** reads $0.00.

The total is shown in your default currency until you choose a different one.

### How to change the total spend currency

1. On the **Spend** page, optionally select the rows you want to total using the checkboxes. Leave everything unselected to convert the whole search result.
2. In the footer, select the **Total spend** amount, then select **Currency**.
3. In the currency picker, search for and select the currency you want.
4. Select **Apply**.

The **Total spend** amount updates to show the converted value in the currency you selected. Select **Reset** in the picker to return to your default currency.

Conversion works across the different ways you can view and select expenses:

- **Nothing selected:** converts the total for the entire search result.
- **Individual expenses:** converts the total of the expenses you've checked, even if some fall on a later page after scrolling.
- **Reports:** converts the total of the reports you've selected.
- **Grouped searches** (for example, grouped by category): converts the grand total, or the totals of the groups you select. You can also mix a whole group with individual expenses from another group, and the footer total includes both.

### When the total spend currency picker is disabled

The currency picker can't be opened in these cases:

- You're offline, because converting the total requires a refresh from Expensify.
- The totals are still loading.

---

## How to sort the Amount column on the Spend page

On a wide screen:

1. On the **Spend** page, select **Expenses**.
2. Select the **Amount** column header to sort from largest to smallest.
3. Select the **Amount** column header again to reverse the order.

On mobile, or in a narrow browser window, the column headers aren't shown, so sort from the **Display** menu instead:

1. On the **Spend** page, select **Expenses**.
2. Select the **Display** icon.
3. Select **Sort by**, choose **Amount**, then select **Apply**.
4. To change the direction, select the **Display** icon again, select **Sort by > Sort order**, choose **Descending** (largest to smallest) or **Ascending** (smallest to largest), then select **Apply**.

The **Amount** column is only sortable when your results are shown as a table. When you group your results, this column reads **Total** instead of **Amount**.

<a id="how-to-select-a-range-of-expenses-with-shiftclick-on-the-spend-page"></a>

## How to select a range of expenses while holding Shift on the Spend page

Web:

1. On the **Spend** page, open a list of expenses or reports, such as **Expenses** or **Reports**, or open a report to see its list of expenses.
2. Select the checkbox next to the first item you want to select.
3. Hold **Shift** and select the checkbox next to the last item.

Everything between the two checkboxes is selected. To adjust the range, hold **Shift** and select a different checkbox.

- Group header checkboxes and the **Select all** checkbox work as usual, even while you hold **Shift**. They don't select a range.
- After you select a group's header checkbox, hold **Shift** and select the checkbox of an expense in that group to keep only the expenses from the top of the group down to that one.
- After you select **Select all** or **Select all on this page**, hold **Shift** and select a row's checkbox to keep only the rows from the top of the list down to that one. Groups that are collapsed stay selected.
- When there are more results than fit on the page, the **Select all** checkbox opens a menu. If you select **Select all** there, every matching item is selected, and holding **Shift** while selecting a checkbox doesn't narrow that selection.
- When your results are grouped, a range only includes expenses in groups that are expanded.
- In **Reports**, a range selects whole reports. To select a range of expenses inside a report, open the report.
- Items that can't be selected, such as expenses being deleted, are skipped.

This feature is not available on mobile.

## How negative amounts sort in the Amount column on the Spend page

The **Amount** column sorts by the signed value each row displays, not by its size. Because credits and refunds are negative amounts:

- Sorting from largest to smallest puts every negative amount below every positive amount, ordered -$1, -$2, -$3 going down.
- Sorting from smallest to largest puts every negative amount above every positive amount.

A -$4,000 credit therefore sorts below a $10 expense rather than next to a $4,000 expense.

---

<a id="filters"></a>
<a id="how-to-filter-expenses-and-reports"></a>

## How to search expenses and reports

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Spend**.
2. Choose **Expenses** to find individual expenses, or **Reports** to find expense reports.
3. Enter a keyword in the search field to narrow the current list, or select **Filters** to search by specific criteria.
4. Open a matching expense or report to view its details.

The search field on the **Spend** page matches keywords. To search for a merchant within a date range, combine the merchant keyword with a **Date** filter rather than typing a phrase such as “Uber in March” into that field.

### How to describe your search

If you’re not sure which filters to use, let Concierge apply them from a description:

1. Open **Spend > Expenses** or **Spend > Reports**, then select **Filters**.
2. In **Describe your search**, enter details you remember, such as the merchant or report name, amount, submitter, or approximate date.
3. Select **Apply**.
4. Review the results and adjust the filters if needed.

For example, enter “Uber expenses from March” in **Describe your search** to have Concierge apply search filters.

## How to apply filters in New Expensify

On web:

1. In the navigation tabs on the left, select **Spend**.
2. Select **Filters**.
3. Select **Type** and choose **Expense**, **Expense report**, **Chat**, **Invoice**, **Trip**, or **Task**.
4. Select the filters you want to apply. Available filters vary based on the selected **Type**.

Selected filter values are applied to the list immediately.

On mobile:

1. In the navigation tabs on the bottom, select **Spend**. 
2. Select the **Filters** icon next to the search field. 
3. Select **Type** and choose **Expense**, **Expense report**, **Chat**, **Invoice**, **Trip**, or **Task**.
4. Select **Save**.
5. Select the filters you want to apply. Available filters vary based on the selected **Type**.
6. Select **Save** after selecting each filter.
7. Select **View results**. 

For more advanced filtering, select the **Search** icon in the top-right corner and enter search operators in the search bar that opens. Operators entered in the **Spend** page’s keyword field are treated as keywords, not filters. [Learn how to use search operators to filter and analyze](/articles/new-expensify/reports-and-expenses/Use-Search-Operators-to-Filter-and-Analyze).

## How filtering works on the Spend page

1. Apply filters to view only the results that match your criteria.
2. Once filters are applied:
   - The list updates in realtime
   - The **Select all** option applies *only* to the filtered results—not everything

Combine filters with a keyword search to narrow the results further. For example, use **Workspace**, **Status**, and **Date** to find expenses or reports for a particular workspace and period. Your results only include items you have permission to view.

### How to clear a search and reset filters

1. Select **X** in the search field to clear the keyword text.
2. Select **Reset** to clear filters on web. On mobile, select **Filters**, then **Reset**.
3. Review the results before adding new filters.

In a saved search, **Reset** restores the filters originally saved with that search. To start from the main list instead, open **Spend > Expenses** or **Spend > Reports**, then clear the keyword text and reset filters there.

### What to check if an expense, receipt, or report is missing

If clearing your search and filters doesn't reveal the item, use the relevant troubleshooting guide:

- [Find a Missing Receipt or Expense](/articles/new-expensify/reports-and-expenses/Find-a-Missing-Receipt-or-Expense) covers wrong accounts, receipt attachments, and failed receipt scans.
- [Find a Missing Report](/articles/new-expensify/reports-and-expenses/Find-a-Missing-Report) covers report permissions, deleted reports, and unexpected filters.

## How to filter by archived workspaces on the Spend page

Archived workspaces appear in the **Workspace** filter. When you have archived workspaces, the filter shows separate **Active** and **Archived** sections. Use **Select all** in either section to filter by all active or all archived workspaces with one selection.

Reports from archived workspaces appear only when you search for them or filter for them on the **Spend** page, and they always rank below reports from active workspaces. To keep working on a report from an archived workspace, select it and use **Change workspace** to move it to an active workspace. You can move several reports at once from the selection bar. [Learn more about archived workspaces](/articles/new-expensify/workspaces/Archive-a-Workspace).

## How to export from the Spend page

The **Current view** option within the **Export** menu lets you download a CSV of exactly what you're currently seeing on the **Spend** page—your active filters, column configuration, and ordering are all preserved. The exported file is named `Expensify_<current_view>_<unique id>.csv`. Once you initiate the export, you can choose to wait for the download to finish or have **Concierge** send it to you once it's ready.

Reports from archived workspaces export with the archived workspace name, not a blank workspace name.

For more detail on every export method, see [how to export from the Spend page](/articles/new-expensify/reports-and-expenses/Search-and-Download-Expenses).

---

<a id="smart-suggestions"></a>

## How to use smart suggestions

Smart suggestions recommend the next best action based on your activity.

## Where smart suggestions appear

- **SelfDM**: Suggests unreported expenses to add to a report.
- **Empty draft reports**: Prompts you to add recent unreported expenses.
- **Global create/quick actions**: Suggests creating a report if you frequently submit grouped expenses.

## How smart suggestions help you report faster

If you create a draft report and have unreported expenses in your self-DM, a prompt may appear to add those expenses quickly. Smart suggestions also:

- Reduce manual effort  
- Encourage on-time reporting  
- Help new members take the right actions

---

# FAQ

## Can I export reports from the Spend page?
Yes! Select **Current view** within the **Export** menu to download a CSV of exactly what you're seeing—your active filters, columns, and ordering are all preserved. You can also use a template-based export for a standard set of columns. Learn more about [exporting from the Spend page](/articles/new-expensify/reports-and-expenses/Search-and-Download-Expenses).

## Where did the Insights on the Spend page go?
The **Spend over time**, **Top categories**, **Top merchants**, and **Top spenders** charts moved from the **Insights** section of the **Spend** page to the **Insights** page. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights** to see them. For more details about insights, see [Learn About Insights](/articles/new-expensify/insights/Learn-About-Insights).

Violation insights also moved from **Spend** to **Insights > Compliance**, available to workspace admins and auditors on Control workspaces. [Learn how to view compliance insights](/articles/new-expensify/insights/Explore-Compliance-Insight).

## Do smart suggestions work on mobile?
Yes, smart suggestions also appear in the **Inbox** and draft reports on mobile.

## When do report previews update?
Previews update in realtime as expenses are added or removed. Deleted reports are removed from the chat preview.

## Can someone comment on a report?
Yes. When someone comments, a **Comments** section appears in the preview, and the layout adjusts to accommodate the discussion.

## Why can't I change the total spend currency?
The currency picker is only disabled in two cases: when you're offline, or while the totals are still loading. Both happen because converting the total requires a refresh from Expensify. Reconnect or wait for the totals to finish loading to enable it.

Otherwise, it always works. You can convert with nothing selected (which converts the whole search), or with any selection. That includes individual expenses on later pages, reports, and grouped searches.
