---
title: How to Resolve the XERO96 Export Error in Xero
description: Learn what the XERO96 export error means and how to update non-reimbursable expenses with a zero amount so you can export your report to Xero.
keywords: XERO96, XERO96 export error, Xero zero amount expense, UnitAmount must not be equal to zero, non-reimbursable expense zero amount, Xero bank transaction export failed, Expensify Xero export error, workspace admin
internalScope: Audience is workspace admins and approvers using the Xero integration. Covers resolving the XERO96 export error caused by non-reimbursable expenses with a zero amount. Does not cover Xero export mapping configuration, or reports that were partly exported to Xero before this check existed.
---

# How to Resolve the XERO96 Export Error in Xero

If you see the error:

XERO96 Export Error: Xero doesn't accept non-reimbursable expenses with a zero amount: [merchant names]. Please update their amounts and try exporting again.

This message appears in the **Export results** window after you export a report. If the report was exported automatically, the error appears in the report comments.

It means one or more non-reimbursable expenses on the report have a total of 0.00, so the report was not exported. Nothing was sent to Xero, including the bill for any reimbursable expenses on the same report.

---

## Why the XERO96 export error happens in Xero

Non-reimbursable expenses export to Xero as bank transactions, and Xero rejects any bank transaction line with a zero amount. Expensify checks for these expenses before it sends anything, so the report isn't left partly exported in Xero.

The XERO96 error typically indicates:

- An expense was created with a merchant but no amount, and a receipt was attached. SmartScan doesn't overwrite details that were entered before the scan finished, so the total stays 0.00.
- A total of 0.00 was entered by mistake.

This is an expense amount issue, not a Xero export mapping configuration error.

---

## How to update the zero-amount expenses for the XERO96 export error

The error lists the merchant of each expense with a zero amount.

1. Go to **Reports**.
2. Select the report that failed to export.
3. If the report is approved, select **Unapprove**.
4. Select an expense listed in the error.
5. Enter the correct amount in the **Total** field, using the attached receipt if there is one.
6. Select **Save**.
7. Repeat steps 4 to 6 for each expense listed in the error.
8. Select **Approve**.

If **Auto Sync** is enabled, Concierge exports the report automatically once it's approved. Otherwise, export the report again manually.

---

## How to export the report to Xero again after fixing the XERO96 export error

1. Go to **Reports**.
2. Select the report.
3. Select **Export to**.
4. Select **Xero**.

---

# FAQ

## Was anything exported to Xero when the XERO96 export error appeared?

No. The export stops before anything is sent to Xero, so exporting the report again doesn't create duplicate bills or bank transactions.

## Why can't I edit the amount of an expense listed in the XERO96 export error?

Approved expenses can't be edited until the report is unapproved, and company card expenses have a fixed amount that can't be changed. [Learn more about who can edit expenses](/articles/expensify-classic/expenses/Edit-expenses).
