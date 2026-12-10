---
title: Export Reports to Digits
description: Learn how to export one or more reports to Digits, mark reports as exported, and fix Digits export errors.
keywords: [New Expensify, export to Digits, Digits export, bulk export to Digits, export multiple reports to Digits, mark as exported, Digits export failed, export again, Digits vendor bill, Digits transaction, workspace admin, preferred exporter]
internalScope: Audience is workspace admins and preferred exporters on a workspace connected to Digits. Covers exporting a single report or multiple reports to Digits, marking reports as exported, exporting a report again, and fixing export errors. Does not cover connecting Digits, configuring export settings, or exporting reports to CSV.
order: 3
---

# Export Reports to Digits

Export approved reports from Expensify to Digits, one at a time or in bulk. If you already entered a report in Digits yourself, you can mark it as exported instead.

If **Auto-sync** is on, Expensify exports reports automatically based on your **Export method**. Use the steps below to export a report manually, retry a failed export, or export several reports at once.

---

## Who can export reports to Digits

To export a report to Digits, you must:

- Be a workspace admin or the preferred exporter.
- Have an approved, paid, or closed expense report.
- Use a workspace connected to Digits.

Learn how to [connect to Digits](/articles/new-expensify/connections/accounting/digits/Connect-to-Digits).

---

## What to set up in Digits before exporting vendor bills

Reimbursable expenses export as vendor bills to the Digits vendor whose email matches the report submitter's email. Expensify doesn't create vendors in Digits for submitters.

Before you export reimbursable expenses, make sure each person who submits reports has a vendor in Digits with the same email address they use in Expensify.

---

## How to export a report to Digits

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Open the report you want to export to Digits.
3. Select **More**.
4. Select **Export**.
5. Select **Export to Digits**.

If **Auto-sync** is off, or the last export failed, you can also select **Export to Digits** at the top of the report.

Reimbursable expenses export as vendor bills, and company card expenses export as transactions. The report history shows when the export starts and when it finishes.

---

## How to mark a report as exported to Digits

Mark a report as exported when you already entered it in Digits and don't want Expensify to export it. This only records the export in Expensify and doesn't create anything in Digits.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Open the report.
3. Select **More**.
4. Select **Export**.
5. Select **Mark as exported**.

The report history shows that the report was marked as manually exported to Digits.

---

## How to export multiple reports to Digits

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the checkbox next to each report you want to export, or use the top checkbox to select all.
3. In the selection bar, select **Export**.
4. Select **Digits**.

Only eligible reports are exported. If some selected reports aren't eligible, or aren't on a workspace connected to Digits, Expensify asks you to confirm exporting only the eligible ones. Draft and outstanding reports can't be exported.

**Note:** You can only export reports together when their workspaces connect to the same Digits company.

---

## How to mark multiple reports as exported to Digits

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the checkbox next to each report you already entered in Digits.
3. In the selection bar, select **Export**.
4. Select **Mark as exported** with the Digits icon.

Marking reports as exported only updates Expensify. It doesn't create vendor bills or transactions in Digits. If some selected reports aren't eligible, Expensify asks you to confirm marking only the eligible ones.

---

## What happens when you export a report to Digits again

If a report was already exported, Expensify shows a **Careful!** message before exporting it again. Select **Yes, export again** to export a second copy, or **Cancel** to stop.

Exporting again can create duplicate records in Digits, such as a second vendor bill for the same report. Check Digits for the records from the first export before you export again.

---

## How to fix a failed export to Digits

When an export fails, the report history shows **failed to export this report to Digits**, followed by the reason. Common errors include:

- **No Digits vendor matches** means Digits has no vendor with the submitter's email address. Vendor bills go to the Digits vendor whose email matches the submitter's. Add the submitter as a vendor in Digits with that email, then export the report again.
- **Please select a Digits company card account** means company card expenses have no Digits account to post to. Choose a **Company card account** in your Digits export settings, then export the report again.
- **Please map the Reimbursement accounts payable label to a category in Digits** means the **Reimbursement accounts payable** label in Digits isn't linked to a category, so vendor bills have no accounts payable category to use. Map that label to your accounts payable category in Digits, then export the report again.
- **Digits only supports workspaces that use USD** means the report isn't in USD. Digits only accepts USD reports, so this report can't be exported to Digits.

Learn how to [configure Digits export settings](/articles/new-expensify/connections/accounting/digits/Configure-Digits).

---

# FAQ

## Why don't I see **Export to Digits** on a report?

The report may not be approved, paid, or closed yet. Draft and outstanding reports can't be exported. You also need to be a workspace admin or the preferred exporter.

## Why don't I see **Export to Digits** at the top of a report?

When **Auto-sync** is on, Expensify exports reports automatically, so the button only appears at the top of the report if the last export failed. You can still export from **More > Export**.

## Can I export individual expenses to Digits?

No. You export whole reports to Digits. Reimbursable expenses become vendor bills and company card expenses become transactions.

## Why does my report say **No Digits vendor matches** when exporting to Digits?

Digits couldn't find a vendor with the same email address as the person who submitted the report. Add that person as a vendor in Digits, make sure the email addresses match, and export the report again.
