---
title: Error XERO96 - Non-reimbursable expenses have a zero amount
description: Resolve the error "Xero doesn't accept non-reimbursable expenses with a zero amount" by updating the amount of each listed expense and exporting the report again.
keywords: [XERO96, XERO96 export error, Xero zero amount expense, UnitAmount must not be equal to zero, non-reimbursable expense zero amount, Xero bank transaction export failed, workspace admin]
internalScope: Audience is workspace admins and approvers using the Xero integration in New Expensify. Covers resolving the XERO96 export error caused by non-reimbursable expenses with a zero amount. Does not cover Xero export mapping configuration, or reports that were partly exported to Xero before this check existed.
contentType: task
platform: [web, mobile]
---

# Error XERO96 - Non-reimbursable expenses have a zero amount

## What the XERO96 export error means

If a report shows this error:

> XERO96 Export Error: Xero doesn't accept non-reimbursable expenses with a zero amount: [merchant names]. Please update their amounts and try exporting again.

One or more non-reimbursable expenses on the report have an amount of 0.00, so the report wasn't exported. Nothing was sent to Xero, including the bill for any reimbursable expenses on the same report.

## Why the XERO96 export error happens

Non-reimbursable expenses export to Xero as bank transactions, and Xero rejects any bank transaction line with a zero amount. Expensify checks for these expenses before it sends anything, so the report isn't left partly exported in Xero.

An expense usually has a zero amount because:

- It was created with a merchant but no amount, and a receipt was attached. SmartScan doesn't overwrite details that were entered before the scan finished, so the amount stays 0.00.
- An amount of 0.00 was entered by mistake.

## How to update zero-amount expenses to fix the XERO96 export error

The error lists the merchant of each expense with a zero amount.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Open the report that failed to export.
3. If the report is approved, select **More**, then select **Unapprove**.
4. Select an expense listed in the error, then select **Amount**.
5. Enter the correct amount, using the attached receipt if there is one, then select **Save**.
6. Repeat steps 4 and 5 for each expense listed in the error.
7. Select **Approve**.
8. If **Auto-sync** is disabled, select **Export to Xero**.

With **Auto-sync** enabled, the report exports to Xero automatically after it's approved.

# FAQ

## Does exporting the report again create duplicates in Xero?

No. The XERO96 export error stops the export before anything is sent to Xero, so exporting the report again doesn't create duplicate bills or bank transactions.

## Why can't I edit the amount of an expense listed in the XERO96 export error?

Approved reports are locked until they're unapproved, and company card expenses have a fixed amount that can't be changed. [Learn how to edit expenses in approved or paid reports](/articles/new-expensify/reports-and-expenses/Managing-Expenses-in-a-Report#how-to-edit-expenses-in-approved-or-paid-reports).
