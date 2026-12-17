---
title: How to Export Expenses
description: Learn how to export expenses from the Expenses page to CSV using default or custom export templates, and how to download their receipts, in New Expensify.
keywords: [New Expensify, export expenses, CSV export, download expenses, download receipt, download receipts, expense receipts, receipt zip, expense export template, bulk export expenses, expense data]
internalScope: Audience is all members. Covers exporting expenses from the Expenses page to CSV using export templates (both individually and in bulk), exporting grouped expenses, and downloading the receipts on selected expenses. Does not cover exporting reports to CSV or PDF (see Export-Reports.md), exporting to an accounting integration, or company card reconciliation.
---

# How to export expenses

Export expenses from the Expenses page using export templates to download a CSV file.

If you’re trying to export a specific type of data, use the guides below: 
 - Expensify Card expenses: [View and Reconcile Expensify Card Expenses](/articles/new-expensify/expensify-card/View-and-Reconcile-Expensify-Card-Expenses).
 - Company card expenses: [Statement Matching and Reconciliation](/articles/new-expensify/reports-and-expenses/Statement-Matching-and-Reconciliation).
 - Full expense reports: [How to Export Reports](/articles/new-expensify/reports-and-expenses/How-to-Export-Reports). 

## How to export a single expense

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Spend** > **Expenses**.
2. Open the expense you want to export.
3. Select **More**.
4. Select **Export**.
5. Choose an export template from the menu that appears. 

File delivery depends on your selection and export template. See [Where do I find the exported file?](#where-do-i-find-the-exported-file).

## How to export multiple expenses

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Spend** > **Expenses**.
2. Select the checkbox next to each expense you want to export, or use the top checkbox to select all.
3. On the selection bar, choose **Export**.
4. Choose an export template from the menu that appears. 

File delivery depends on your selection and export template. See [Where do I find the exported file?](#where-do-i-find-the-exported-file).

## How to download the receipts on selected expenses

You can download the receipts attached to your selected expenses in a single ZIP file.

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Spend** > **Expenses**.
2. Select the checkbox next to each expense whose receipt you want to download, or use the top checkbox to select all.
3. On the selection bar, choose **Download receipts**.
4. Wait for the files to finish preparing. The zip file downloads automatically when it's ready. If it doesn't, select **Download file** to save it to your device.

**Note:** This action only appears when at least one selected expense has a receipt. It reads **Download receipt** when exactly one selected expense has a receipt, and **Download receipts** when more than one does. Deleted expenses are not included in the download.

## How to export the columns currently displayed using Current view

Use **Current view** to download a CSV that matches the columns currently shown on the **Expenses** page, instead of a fixed export template.

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Spend** > **Expenses**.
2. Select **Display**, then select **Edit columns** to choose which columns appear on the page.
3. Select the checkbox next to each expense you want to export, or use the top checkbox to select all.
4. On the selection bar, choose **Export**.
5. Select **Current view**.

The CSV includes one row per expense using the same columns displayed on the page. When a **Group by** filter is applied, the CSV keeps each group as its own section. Each group row uses the group columns currently shown on the page (for example, **Category**, **Expenses**, and **Total**), and group columns hidden on the page are left out.

## How to export grouped expenses

When you group expenses on the **Spend** page, you can keep each group intact in the exported CSV.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Spend > Expenses**.
2. Select **Display > Group by** and choose how to group your expenses, such as **Category**, **Merchant**, **Tag**, or **Card**.
3. Select **Apply**.
4. Select the checkbox next to each group you want to export, or use the top checkbox to select all.
5. On the selection bar, choose **Export**.
6. Select **Current view**, or select **Current view (groups only)** to export only the group rows without the expenses in each group.

Each group appears as its own section. The group row uses the group columns currently shown on the page, and the expenses below it use the expense columns currently shown on the page. The column you grouped by is always included. Adjust the columns using **Display > Edit columns**.

If you expand a group and select individual expenses instead of the group, each selected expense is exported as its own row without grouping. You can also mix both selections: fully selected groups include all their expenses, while partially selected groups include only the expenses you selected.

---

# FAQ

## What export templates can I choose from? 

Expensify offers pre-built export templates, or you can build your own custom export template. 

   - **Basic export** - Essential fields including date, amount, merchant, category, and receipt URL.
   - **All Data - expense level** - One row per expense with all available data fields.
   - **Canadian Multiple Tax Export** - One row per expense with a separate column for each tax (such as GST and PST). This template only appears when the workspace currency is set to CAD.
   - **Custom templates** - Any custom template created by you or your Workspace Admin, if available.

## Where do I find the exported file?

**Basic export** and **Current view** download directly to your device when you export selected expenses or use **Select all on this page**. Other templates, and exports using **Select all** to include every matching expense, are prepared in the background.

While the file is preparing, wait for it to download automatically or select **Send me the file when it's ready** to receive it through Concierge and by email instead. If the download doesn't start when the file is ready, select **Download file**.

## Can I customize which columns appear in the export?

Yes. Select **Current view** to download a CSV that matches the columns currently shown on the **Expenses** page. Adjust which columns appear by selecting **Display** > **Edit columns**. You can also select a custom export template during export, if your Workspace Admin has created one.

## Why don't I see certain export templates?

If all selected expenses are deleted, only the **Basic export** template is available. Other export templates require a report, and deleted expenses are not associated with any report.

## What happens if I refresh the page while my receipts are preparing?

Your download keeps preparing, and the status window comes back on its own. Expensify tracks each download that is still preparing or ready to save, so when you refresh the page or close and reopen Expensify, the status window reappears with the current status. Select **Download file** once it shows **Your file is ready!**.

## Why don't I see Download receipt or Download receipts for my selected expenses?

This action only appears when at least one selected expense has a receipt attached. If none of the selected expenses have receipts, the option is hidden.

## Why does the receipt download option sometimes read Download receipt instead of Download receipts?

The label follows the number of receipts the download will include. It reads **Download receipt** when exactly one selected expense has a receipt, and **Download receipts** when more than one does. The download itself is the same either way.

## Are deleted expenses included when I download receipts?

No. Deleted expenses are excluded from the download, even if they had a receipt. Only the receipts on your live selected expenses are included in the zip file.

## The data looks wrong in Excel. How can I fix it?

Long IDs may appear in scientific notation. To fix this:
1. Open Excel and go to **File** > **Import**.
2. Select your CSV file and follow the prompts.
3. Set the report or transaction ID column to **Text** format.

## Why are leading zeros missing in my export?

Excel may remove leading zeros automatically. To prevent this:
1. Open Excel and go to **File** > **Import**.
2. Select your CSV file.
3. Set the relevant columns to **Text** format.
