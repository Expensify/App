---
title: Export Reports to an Accounting Integration
description: Export approved or paid expense reports from New Expensify to your accounting system, either directly through a supported integration or with a flat-file export template.
keywords: [New Expensify, export to accounting, direct integration, indirect integration, flat-file export, flat file import, accounting export template, Connections, export report to QuickBooks, export to Xero, export to NetSuite, export to Sage Intacct, export to accounting integration, Export to, bulk export reports, mark as exported, export again, Yes, export again, auto-sync, preferred exporter, export failed, duplicate export]
internalScope: Audience is workspace admins. Covers telling direct and indirect accounting integration connections apart, exporting single or multiple reports to a directly connected integration, how auto-sync affects manual export, marking reports as exported, exporting a report again, and exporting reports for an indirect (flat-file) integration with its export template. Does not cover connecting an integration, setting up an indirect integration, configuring export settings, or fixing integration-specific export errors.
contentType: task
platform: new-expensify
---

# Export Reports to an Accounting Integration

Export expense reports to your accounting system through a direct integration or with a flat-file export template.

---

## How to tell whether your accounting connection is direct or indirect

In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.

- **Direct integration:** Your accounting system, such as QuickBooks Online, Xero, NetSuite, or Sage Intacct, is connected and appears on the **Connections** page. You can export reports directly to it.
- **Indirect integration:** Your accounting system isn’t connected to Expensify. Export reports to a spreadsheet with your accounting package’s export template, then import the file into your accounting software. [Learn how to export reports for an indirect integration](#how-to-export-reports-for-an-indirect-integration).

[Learn how to connect an accounting integration](/new-expensify/hubs/connections/).

---

## How Auto-sync exports reports

**Auto-sync** is available for direct integrations. When it’s enabled in your workspace’s accounting configuration, eligible reports export automatically based on the **When to Export** setting:

- **Cash:** Out-of-pocket expenses export when they’re paid.
- **Accrual:** Out-of-pocket expenses export when the report receives final approval.

Non-reimbursable expenses export when the report receives final approval.

Auto-sync doesn’t apply to indirect integrations. Export those reports manually with your accounting package’s export template.

---

## Who can export reports to a direct integration

You must be a workspace admin, and the workspace must be connected to an accounting integration.

For manual export, a report must be **Approved**, **Paid**, or **Done**. Draft and Outstanding reports can’t be exported. When Auto-sync is enabled, reports export automatically based on the **When to Export** setting. 

---

## How to export a report to an accounting integration

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Open the report.
3. Select **More (⋮)**, then select **Export**.
4. Select **Export to [integration name]**.

If Auto-sync is off or the last export failed, you can also select **Export to [integration name]** at the top of the report or on its preview in the workspace chat.

The report’s history shows when the export starts and finishes.

---

## How to export multiple reports to an accounting integration

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the reports you want to export.
   - On web, select the checkbox next to each report.
   - On mobile, press and hold a report, select **Select**, then select the other reports. Select **[number] selected**.
3. Select **Export**, then select your integration’s name.

If some selected reports can’t be exported, such as reports that aren’t approved yet or belong to a workspace connected to a different integration, Expensify asks you to confirm exporting only the eligible reports. Reports connected to different companies in the same integration can’t be exported together.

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

## How to export reports for an indirect integration

If your accounting system isn't connected to Expensify, export your reports to a spreadsheet with the export template for your accounting package, then import that file into your accounting software.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the reports you want to export.
   - On web: Select the checkbox next to each report.
   - On mobile: Press and hold a report, choose **Select**, then select the other reports. Choose **[number] selected**.
3. Select **Export**, then choose the export template for your accounting package.
4. Import the file into your accounting software.

The export template for your accounting package is added when you choose that package as your indirect integration. [Learn how to set up an indirect accounting integration](/articles/new-expensify/connections/accounting/Indirect-Accounting-Integrations). [Learn how export templates and file delivery work](/articles/new-expensify/reports-and-expenses/Learn-About-Export-Templates-and-File-Delivery).

**Mark as exported** is only available for direct integrations, so reports exported with a template aren't marked as exported in Expensify.

---

# FAQ

## Why don't I see Export to [integration name] at the top of a report?

When **Auto-sync** is enabled, Expensify exports the report for you, so the button only appears if the last export failed. You can still export from **More (⋮) > Export**. The button also doesn't appear once a report is exported, or while an export is in progress.

## What should I do if an export fails?

The report's history shows the error and the reason. Fix the problem in Expensify or in your accounting software, then export the report again. Each accounting integration has its own troubleshooting articles for specific error codes.
