---
title: Error XERO96 - Non-reimbursable expenses have a zero amount
description: Resolve the error "Xero doesn't accept non-reimbursable expenses with a zero amount" by updating the amount of each listed expense and exporting the report again.
keywords: XERO96, Xero zero amount, non-reimbursable expense zero amount, UnitAmount must not be equal to zero, Expensify Xero export error, workspace admin
internalScope: Audience is Workspace Admins using the Xero integration in New Expensify. Covers resolving the XERO96 export error related to non-reimbursable expenses with a zero amount. Does not cover authentication or chart of accounts configuration issues.
---

# Error XERO96 - Non-reimbursable expenses have a zero amount

If you see the error:

XERO96 Export Error: Xero doesn't accept non-reimbursable expenses with a zero amount: [merchant names]. Please update their amounts and try exporting again.

This means one or more non-reimbursable expenses on the report have an amount of 0.00. The error lists these expenses by merchant.

Xero does not accept bank transactions with a zero amount.

---

## Why the XERO96 export error happens in Xero

The XERO96 error typically occurs when:

- A non-reimbursable expense on the report has an amount of 0.00.
- The expense was created with a merchant but no amount, and a receipt was attached afterwards. SmartScan does not overwrite details that were already entered, so the amount stays 0.00.
- An amount of 0.00 was entered by mistake.

Non-reimbursable expenses export to Xero as bank transactions. Expensify checks their amounts before exporting, so nothing is sent to Xero, including the bill for any reimbursable expenses on the same report.

This is an expense amount issue, not a connection issue.

---

## How to fix the XERO96 export error

Follow the steps below to update the amounts and retry the export.

---

## How to update the amount of each expense

1. Open the report that failed to export.
2. If the report is approved, select **More**, then select **Unapprove**.
3. Open each expense listed in the error.
4. Select **Amount**, enter the correct amount using the attached receipt if there is one, then select **Save**.
5. Select **Approve**.

---

# FAQ

## Will exporting the report again create duplicates in Xero?

No. The XERO96 error stops the export before anything is sent to Xero, so exporting the report again does not create duplicate bills or bank transactions.

## Does this error affect reimbursable expenses?

Only non-reimbursable expenses with a zero amount cause this error. However, the whole report is held back, so reimbursable expenses on the same report are not exported until the amounts are updated.

## Can I fix this error after the report is paid?

Yes, if the payment can still be canceled. Select **More**, then **Cancel payment**, then update the amounts. If **Cancel payment** isn't available, ask your Xero admin or accountant to check which of the report's transactions are missing from Xero and enter them in Xero manually.
