---
title: Learn About Export Templates and File Delivery
description: Learn which export templates are available in New Expensify, how each one lays out your data, and how exported and downloaded files reach you.
keywords: [New Expensify, export template, export templates, Basic export, Current view, All Data - expense level, All Data - report level, Canadian Multiple Tax Export, Reconciliation - All Expenses, custom export template, one row per report, one row per expense, CSV columns, Preparing download, Send me the file when it's ready, Your file is ready, Download file, export not downloading, file from Concierge, Export failed, Excel scientific notation, leading zeros]
internalScope: Audience is all members. Covers the export templates offered when exporting expenses or reports to a spreadsheet, how Current view differs from a template, and how exported and downloaded files are delivered (immediate download, background preparation, Concierge delivery, refresh behavior). Does not cover the steps to export or download (see Export Expenses and Reports to a Spreadsheet and Download Reports and Receipts), building custom templates, or exporting to an accounting integration.
contentType: topic
platform: new-expensify
---

# Learn About Export Templates and File Delivery

When you export expenses or reports to a spreadsheet, the export template you choose decides which columns the CSV file has and whether each row is an expense or a report. **Current view** is the alternative to a template: it copies the columns shown on the **Spend** page.

Small exports download to your device right away. Larger exports, and most downloads of PDFs and receipts, are prepared in the background, and you can wait for the file or have Concierge send it to you.

---

## What export templates are available

| Template | One row per | When it appears |
| --- | --- | --- |
| **Basic export** | Expense | Always, except when your results are grouped. Includes date, amount, merchant, category, and receipt URL. |
| **All Data - expense level** | Expense | Always. Includes every available field. |
| **All Data - report level** | Report | Only when you select whole reports. Includes report-level data. |
| **Canadian Multiple Tax Export** | Expense | Only when the workspace's output currency is CAD. Adds a separate column for each tax, such as GST and PST. |
| **Reconciliation - All Expenses** | Expense | Only for workspace admins and card admins on a workspace with company cards or the Expensify Card enabled. Built for month-end reconciliation, including card statement activity. |
| Custom templates | Set by the template | When you or your workspace admin have created one. Custom templates are listed above the default templates. |

Which templates you see also depends on what you selected. For example, templates aren't offered for deleted expenses, and they're hidden when you clear some items after using **Select all**. [Learn how to export expenses and reports to a spreadsheet](/articles/new-expensify/reports-and-expenses/Export-Expenses-and-Reports-to-a-Spreadsheet).

---

## How Current view differs from an export template

**Current view** exports exactly what you see on the **Spend** page: the columns you chose with **Display > Edit columns**, your filters, and your sort order. Use it when you want a specific set of columns without building a template.

When your expenses are grouped, **Current view** keeps each group as its own section, and **Current view (groups only)** exports just the group rows. **Current view** is only available on the **Spend** page, not from inside a report.

---

## When to use an expense-level or report-level template

Expense-level templates, such as **Basic export** and **All Data - expense level**, create one row per expense. Use them when you need the details of each expense, such as for categorizing or auditing spend.

**All Data - report level** creates one row per report with summary data. Use it when you need an overview of each report, such as totals and statuses.

---

## How custom export templates work

Custom templates let you choose your own columns and formulas. They're built in Expensify Classic, either for your own account or by a workspace admin for a whole workspace. Once built, they appear in the **Export** menu in New Expensify. [Learn how to create a custom export template in Expensify Classic](/articles/expensify-classic/spending-insights/Export-Expenses-And-Reports#create-a-custom-export-template).

---

## How exported and downloaded files reach you

Files reach you in one of two ways.

**Downloaded right away:** **Basic export** and **Current view**, when you select specific items or use **Select all on this page**. **Download report** for a single report is similar: a window shows while the PDF is generated, then the file downloads.

**Prepared in the background:**

- Every other export template
- Any export that uses **Select all** to include every matching result
- **Download reports** for more than one report
- **Download receipt** and **Download receipts**

While a file is being prepared, a **Preparing download...** window appears. You can keep it open until the window shows **Your file is ready!** and select **Download file**, or select **Send me the file when it's ready** to close the window and have Concierge send you a message with the file. If the file can't be created, you'll see **Export failed** instead.

Very large exports that use **Select all** include the first 50,000 reports that match your search.

---

## What happens if you refresh or close Expensify while a file is preparing

The file keeps preparing. When you refresh the page or reopen Expensify, the **Preparing download...** window comes back with the current status, so you can still select **Download file** once it's ready.

This doesn't apply to files that download right away, including a single report's PDF. If you refresh while a single report's PDF is generating, select **Download report** again. It also doesn't apply to files you asked Concierge to send, which arrive in a chat message instead.

---

## Related articles

- [Export expenses and reports to a spreadsheet](/articles/new-expensify/reports-and-expenses/Export-Expenses-and-Reports-to-a-Spreadsheet)
- [Download reports and receipts](/articles/new-expensify/reports-and-expenses/Download-Reports-and-Receipts)

---

# FAQ

## Why do long IDs look wrong when I open the CSV in Excel?

Excel can show long report or transaction IDs in scientific notation, such as 1.79E+15. Import the file instead of opening it: in Excel, go to **File > Import**, select the CSV file, and set the ID columns to **Text** format.

## Why are leading zeros missing in my export?

Excel removes leading zeros from numbers. Import the file with **File > Import** and set the affected columns to **Text** format.

## Why do I see a 404 error when I open a receipt URL from an export?

Receipt URLs only open when you're signed in to Expensify. Sign in to your Expensify account in the same browser, then open the link again.
