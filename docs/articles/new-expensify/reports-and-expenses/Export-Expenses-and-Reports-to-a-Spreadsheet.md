---
title: Export Expenses and Reports to a Spreadsheet
description: Export selected expenses or reports from the Spend page to a CSV spreadsheet using an export template or Current view.
keywords: [New Expensify, export to CSV, export to spreadsheet, export to Excel, download CSV, download expenses, download expense data, export expenses, export reports, export template, Basic export, Current view, Current view (groups only), All Data - expense level, All Data - report level, bulk export, export grouped expenses, export all expenses]
internalScope: Audience is all members. Covers exporting selected expenses or reports to a CSV file with an export template or Current view, from the Spend page or from inside a report, including grouped exports. Does not cover what each export template contains or how files are delivered (see Learn About Export Templates and File Delivery), downloading report PDFs or receipts (see Download Reports and Receipts), or exporting reports to an accounting integration.
contentType: task
platform: new-expensify
---

# Export Expenses and Reports to a Spreadsheet

Export expenses or reports to a CSV file that you can open in Excel, Google Sheets, or another spreadsheet app. Select the expenses or reports on the **Spend** page, select **Export**, then choose an export template or **Current view**.

Exporting to a spreadsheet saves a copy of your data. It doesn't change your expenses or reports, and it doesn't send anything to your accounting software.

---

## Who can export expenses and reports to a spreadsheet

Any member can export the expenses and reports they can see on the **Spend** page.

---

## How to export expenses or reports to a spreadsheet

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses** or **Spend > Reports**.
2. Select the expenses or reports you want to export.
   - On web: Select the checkbox next to each item, or select the checkbox at the top of the list to select everything shown.
   - On mobile: Press and hold an item, select **Select**, then select the other items you want. Select **[number] selected**.
3. Select **Export**.
4. Choose an export template, or choose **Current view** to match the columns shown on the page.

**Basic export** and **Current view** download to your device right away. Other templates are prepared in the background, and you can wait for the file or have Concierge send it to you. [Learn about export templates and file delivery](/articles/new-expensify/reports-and-expenses/Learn-About-Export-Templates-and-File-Delivery).

---

## How to export every expense or report that matches your search

When your results don't all fit on the page, the checkbox at the top of the list offers two choices:

- **Select all on this page** selects only the items currently loaded.
- **Select all** selects every item that matches your search and filters.

After you choose **Select all**, select **Export** and choose a template or **Current view**. Exports that use **Select all** are always prepared in the background.

---

## How to export a report or some of its expenses from inside the report

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Open the report.
3. Choose what to export:
   - **The whole report:** Select **More (⋮)**, then select **Export**.
   - **Some expenses on the report:** Select the checkbox next to each expense, then select **Export** from the selection bar.
4. Choose an export template.

**All Data - report level** only appears when the whole report is selected. **Current view** isn't available inside a report.

---

## How to export the columns shown on the Spend page with Current view

**Current view** exports the expenses or reports you select using the columns, filters, and sort order shown on the **Spend** page, instead of a fixed template. On web in a wide browser window, enable **Feed** using **Display > Edit columns** to show each expense's card feed and include it in the CSV.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses** or **Spend > Reports**.
2. Select **Display**, then select **Edit columns** to choose which columns appear on the page.
3. Select the expenses or reports you want to export.
4. Select **Export**, then select **Current view**.

Choosing columns with **Edit columns** is only available on web. It isn't available on mobile. [Learn how to customize Spend page results](/articles/new-expensify/reports-and-expenses/Customize-Spend-Page-Results).

---

## How to export grouped expenses

When you group expenses on the **Spend** page, you can export the groups and keep each group as its own section in the file.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses**.
2. Select **Display**, select **Group by**, choose a grouping such as **Category**, **Merchant**, **Tag**, or **Card**, then select **Apply**.
3. Select the checkbox next to each group you want to export, or select the checkbox at the top of the list to select every group.
4. Select **Export**.
5. Choose an option:
   - **Current view** exports each group as a section, with a group row followed by the expenses in that group.
   - **Current view (groups only)** exports only the group rows, without the expenses in them.

The group rows use the group columns shown on the page, and the column you grouped by is always included. The expenses under each group use the expense columns shown on the page.

You can mix selections. If you select some whole groups and also expand another group to select only some of its expenses, the file includes every expense from the whole groups and only the expenses you picked from the expanded group.

Export templates are also available when you group by **From**, **Approver**, **Card**, **Withdrawal ID**, **Category**, **Merchant**, **Tag**, or **Violation**. For other groupings, such as **Day**, **Week**, **Month**, **Quarter**, or **Year**, only **Current view** and **Current view (groups only)** are available. **Basic export** isn't offered for grouped results.

---

## Related articles

- [Learn about export templates and file delivery](/articles/new-expensify/reports-and-expenses/Learn-About-Export-Templates-and-File-Delivery)
- [Download reports and receipts](/articles/new-expensify/reports-and-expenses/Download-Reports-and-Receipts)

---

# FAQ

## Can I export a single expense?

Yes. In **Spend > Expenses**, select the checkbox next to the expense, then select **Export**. An open expense doesn't have its own **Export** option.

## Why don't I see All Data - report level?

This template exports one row per report, so it only appears when you select whole reports. Select the reports in **Spend > Reports**, or select every expense when exporting from inside a report.

## Why do I only see Basic export and Current view?

Export templates can't leave items out of a selection. If you choose **Select all** and then clear the checkbox on some items, or clear some expenses inside a selected group, only **Basic export** and **Current view** are offered.

## Why don't I see export templates for deleted expenses?

When every selected expense is deleted, only **Basic export** and **Current view** are available. The other templates export expenses through their reports, and deleted expenses aren't on a report.

## Why can't I export an empty report?

A report with no expenses has nothing to export. If every report you selected is empty, you'll see **You can't export an empty report.** Add expenses to the report or select a different report.
