---
title: Export Reports to an Accounting Integration
description: Export approved or paid expense reports from New Expensify to your connected accounting integration, one at a time or in bulk, and mark reports as exported.
keywords: [New Expensify, export to accounting, export report to QuickBooks, export to Xero, export to NetSuite, export to Sage Intacct, export to accounting integration, Export to, bulk export reports, mark as exported, export again, Yes, export again, auto-sync, preferred exporter, export failed, duplicate export]
internalScope: Audience is workspace admins and preferred exporters on a workspace connected to an accounting integration. Covers exporting a single report or multiple reports to the connected integration, how auto-sync affects manual export, marking reports as exported, and exporting a report again. Does not cover connecting an integration, configuring its export settings, fixing integration-specific export errors, or exporting expense data to a spreadsheet.
contentType: task
platform: new-expensify
---

# Export Reports to an Accounting Integration

Export a report to send it to your connected accounting software, such as QuickBooks Online, Xero, NetSuite, or Sage Intacct. You export whole reports, not individual expenses: every expense on the report goes with it.

If **Auto-sync** is enabled for your integration, Expensify exports reports automatically based on your export settings. Export manually when **Auto-sync** is off, when an export failed, or when you want to export several reports at once.

---

## Who can export reports to an accounting integration

To export a report, you must be a workspace admin or the workspace's preferred exporter, and the workspace must be connected to an accounting integration.

A report can be exported once it's Approved, Paid, or Done. If your workspace uses cash-basis accounting, reports with reimbursable expenses can be exported once they're paid. Draft and Outstanding reports can't be exported.

[Learn how to connect an accounting integration](/new-expensify/hubs/connections/).

---

## How to export a report to an accounting integration

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Open the report.
3. Select **More (⋮)**, then select **Export**.
4. Select **Export to [integration name]**.

When **Auto-sync** is off, or the last export failed, you can also select **Export to [integration name]** at the top of the report or on its preview in the workspace chat.

The report's history shows when the export starts and when it finishes.

---

## How to export multiple reports to an accounting integration

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the reports you want to export.
   - On web: Select the checkbox next to each report.
   - On mobile: Press and hold a report, select **Select**, then select the other reports. Select **[number] selected**.
3. Select **Export**, then select your integration's name.

If some selected reports can't be exported, such as reports that aren't approved yet or that belong to a workspace connected to a different integration, Expensify asks you to confirm exporting only the eligible reports. Reports connected to different companies in the same integration can't be exported together.

---

## How to mark a report as exported

Mark a report as exported when you already entered it in your accounting software yourself. This only records the export in Expensify. Nothing is sent to your accounting software.

- **One report:** Open the report, select **More (⋮)**, select **Export**, then select **Mark as exported**.
- **Several reports:** In **Spend > Reports**, select the reports, select **Export**, then select **Mark as exported** next to your integration's icon.

---

## What happens when you export a report again

If a report was already exported, Expensify shows a **Careful!** message that lists the reports before exporting them again. Select **Yes, export again** to continue, or **Cancel** to stop.

Exporting again can create duplicate entries in your accounting software. Check for the records from the first export before you continue.

---

# FAQ

## Can I export individual expenses to my accounting software?

No. You export whole reports, and every expense on the report goes with it. To get expense data into a spreadsheet instead, [learn how to export expenses and reports to a spreadsheet](/articles/new-expensify/reports-and-expenses/Export-Expenses-and-Reports-to-a-Spreadsheet).

## Why don't I see Export to [integration name] at the top of a report?

When **Auto-sync** is enabled, Expensify exports the report for you, so the button only appears if the last export failed. You can still export from **More (⋮) > Export**. The button also doesn't appear once a report is exported, or while an export is in progress.

## What should I do if an export fails?

The report's history shows the error and the reason. Fix the problem in Expensify or in your accounting software, then export the report again. Each accounting integration has its own troubleshooting articles for specific error codes.
