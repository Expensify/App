---
title: Attach and Edit Receipts on Expenses
description: Learn how to attach, replace, crop, rotate, and translate receipts on expenses in New Expensify, and who can edit receipts after report approval.
keywords: [attach receipt, add additional receipt, replace receipt, crop receipt, rotate receipt, translate receipt, receipt language, expand receipt, missing receipt, receipt upload failed, save receipt, delete expense, eReceipt, electronic receipt, receipt on approved report, receipt on paid report, receipt history, who added a receipt, primary receipt, itemized receipt, receipt export]
internalScope: Covers primary and additional receipts, receipt editing and translation, receipt activity, permissions by report status, export visibility, misplaced receipts, and failed receipt uploads. Excludes SmartScan setup and email forwarding.
contentType: task
platform: new-expensify
---

# Attach and Edit Receipts on Expenses

Attach a receipt directly to an expense so it’s available for review and included in accounting exports and report PDFs. Each expense has one primary receipt. You can also add supporting receipts, such as a card slip alongside an itemized receipt. Exports and downloadable reports include only the primary receipt. Additional receipts stay on the expense in Expensify.

## Who can attach or edit receipts on an expense

Anyone who can see an expense can open its receipt. Who can make changes depends on the expense and the report status.

| Expense or report status | Who can change receipts |
| --- | --- |
| **Unreported** | Only the member who created the expense can attach or replace the primary receipt or add an additional receipt. |
| **Draft** or **Outstanding** | The member who created the expense, the current approver, or a workspace admin can attach or replace the primary receipt or add an additional receipt. |
| **Approved** | Only a workspace admin can attach or replace the primary receipt. |
| **Paid** report | The receipt can't be edited. |
| Personal expense in a one-on-one or group conversation | Only the member who created the expense can attach or replace the primary receipt or add an additional receipt. |

To reopen an approved or paid report so the receipt can be edited, see [Expense and Report Actions](/articles/new-expensify/reports-and-expenses/Expense-and-Report-Actions).

## How to attach a receipt to an expense

1. In the navigation tabs (left on web, bottom on mobile), select **Spend**.
2. Select the expense.
3. In the **Receipt** section, select **Add a receipt**.
4. Choose a file from your device, or take a pho
5. Choose a file from your device, or take a photo (mobile only). 

## How to replace the primary receipt

1. Open the expense.
2. Select the primary receipt to open it.
3. Select **Replace**.
4. Choose a file from your device, or take a photo (mobile only). 

![Receipt with replace icon highlighted]({{site.url}}/assets/images/expense_receipt_replace.png){:width="100%"}

## How to add an additional receipt

Use **Add additional receipt** to keep supporting images on the same expense, such as the back of a paper receipt or a card slip. Use the primary receipt for the image you want included in exports and downloadable reports.

1. Open the expense.
3. On web, hover over the receipt image to show the receipt controls.
4. Select **Add additional receipt**.
5. Choose a receipt image from your device, or take a photo on mobile.

![Receipt image with Add additional icon highlighted]({{site.url}}/assets/images/expense_receipt_hover_add-additional.png){:width="100%"}

## How to translate a receipt

Workspace admins and report approvers can translate receipts into the language selected in their account preferences.

1. Open the expense.
2. On web, hover over the receipt image to show the receipt controls.
3. Select **Translate** to see the translated receipt.
4. Select **View original** to return to the original receipt.

Generated distance and per diem receipts can’t be translated. [Learn how to change your language](/articles/new-expensify/settings/Change-Your-Language).

![Receipt image with Translate icon highlighted]({{site.url}}/assets/images/expense_receipt_hover_translate.png){:width="100%"}

## How to rotate or crop a receipt

You can crop  or rotate uploaded or scanned receipt images. Saving the edited image replaces the original receipt image on the expense.

1. Open the expense.
2. Select the receipt image to open it.
3. Select **Rotate** or **Crop**.
4. Make the desired edits.
5. Select **Save**.

![Receipt with Crop and Rotate icons highlighted]({{site.url}}/assets/images/expense_receipt_crop-rotate.png){:width="100%"}

# FAQ

## Can I see who added a receipt to an expense?

Yes. When someone attaches or replaces a receipt on an existing expense, Expensify posts an “added a receipt” message on the expense that shows who made the change. Expensify also posts a message when someone removes a receipt. Cropping or rotating a receipt, or creating an expense with a receipt already attached, doesn’t post a receipt message.

## What if I added my receipt to a report comment instead of the expense?

Receipts added to report comments stay with the comment. To include a receipt in audits, accounting exports, or report PDFs, attach it as the primary receipt on the expense.

1. Download the receipt from the report comment.
2. Open the expense.
3. If there’s no receipt attached, select **+** in the **Receipt** section and choose the downloaded file. If there’s already a receipt, select **Replace** to make the downloaded file the primary receipt, or **Add additional receipt** to keep it as a supporting image in Expensify.

## Can I use the same receipt for multiple expenses?

Yes. Upload a copy of the receipt file to each expense that needs it.

## Why can’t I see Add additional receipt?

**Add additional receipt** appears when your role and the report status allow you to add a supporting receipt. On web, hover over the receipt image to see the available controls. If you can view the expense, select **Expand** to open the receipt full screen.

## Can I crop or rotate an eReceipt?

No. Expensify supports cropping and rotating uploaded or scanned receipt images, and rotating PDFs in a web browser.

[Learn how to troubleshoot receipts that are missing from an expense, didn’t arrive by email or text, or are missing from an export](/articles/new-expensify/reports-and-expenses/Find-a-Missing-Receipt-or-Expense).

If you see “Receipt upload failed. Save the receipt, or delete the expense and lose it,” select **Save receipt** to download the image to your device. Then recreate the expense and attach the saved receipt. If you select **Delete expense** before saving the receipt, you’ll lose the file.
