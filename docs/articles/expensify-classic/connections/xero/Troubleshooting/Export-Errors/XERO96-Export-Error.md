---
title: XERO96 Export Error in Xero Integration
description: Learn what the XERO96 export error means and how to update non-reimbursable expenses with a zero amount before exporting to Xero.
keywords: XERO96, Xero zero amount, non-reimbursable expense zero amount, UnitAmount must not be equal to zero, Expensify Xero export error, Workspace Admin
internalScope: Audience is Workspace Admins using the Xero integration. Covers resolving the XERO96 export error caused by non-reimbursable expenses with a zero amount. Does not cover authentication or chart of accounts issues.
---

# XERO96 Export Error in Xero Integration

If you see the error:

XERO96 Export Error: Xero doesn't accept non-reimbursable expenses with a zero amount: [merchant names]. Please update their amounts and try exporting again.

This means one or more non-reimbursable expenses on the report have an amount of 0.00. The error lists these expenses by merchant.

Xero does not accept bank transactions with a zero amount.

---

## Why the XERO96 Export Error Happens in Xero

The XERO96 error typically indicates:

- A non-reimbursable expense on the report has an amount of 0.00.
- The expense was created with a merchant but no amount, and a receipt was attached afterwards. SmartScan does not overwrite details that were manually entered, so the amount stays 0.00.
- An amount of 0.00 was entered by mistake.

Non-reimbursable expenses export to Xero as bank transactions. Expensify checks their amounts before exporting, so nothing is sent to Xero, including the bill for any reimbursable expenses on the same report.

This is an expense amount issue, not an authentication or chart of accounts error.

---

## How to Fix the XERO96 Export Error

Follow the steps below to update the amounts and retry the export.

### Update the Amount of Each Expense

1. Open the report.
2. If the report is approved, click **Unapprove**.
3. Open each expense listed in the error.
4. Enter the correct amount in the **Total** field, using the attached receipt if there is one.
5. Click **Save**.
6. Click **Approve**.

### Retry the Export

1. Open the report.
2. Retry exporting to Xero.

If every expense has an amount, the export should complete successfully. If **Auto Sync** is enabled, the report exports automatically after it's approved.

---

# FAQ

## Will Exporting the Report Again Create Duplicates in Xero?

No. The XERO96 error stops the export before anything is sent to Xero, so exporting the report again does not create duplicate bills or bank transactions.

## Does This Error Affect Reimbursable Expenses?

Only non-reimbursable expenses with a zero amount cause this error. However, the whole report is held back, so reimbursable expenses on the same report are not exported until the amounts are updated.
