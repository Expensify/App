---
title: Attach and Edit Receipts on Expenses
description: Learn how to attach, replace, crop, rotate, and translate receipts on expenses in New Expensify, and who can edit receipts after report approval.
keywords: [attach receipt, add additional receipt, replace receipt, crop receipt, rotate receipt, translate receipt, receipt language, expand receipt, missing receipt, receipt upload failed, save receipt, delete expense, eReceipt, electronic receipt, receipt on approved report, receipt on paid report, receipt history, who added a receipt, primary receipt, itemized receipt, receipt export]
internalScope: Audience is Expensify members, report approvers, and workspace admins. Covers primary and additional receipts, receipt editing and translation, receipt activity, permissions by report status, export visibility, misplaced receipts, and failed receipt uploads. Does not cover SmartScan setup or email forwarding.
contentType: task
platform: new-expensify
---

# Attach and Edit Receipts on Expenses

Each expense has one primary receipt, but additional receipts can be added as attachments. To change the primary receipt on an expense use **Replace**, or to attach an additional receipt to the same expense use **Add additional receipt**.

This guide explains how to manage receipts on a single expense. To create separate expenses from multiple receipts, [scan multiple receipts on mobile](/articles/new-expensify/reports-and-expenses/Create-an-Expense#how-to-scan-multiple-receipts-mobile-only) or [bulk upload receipts on web](/articles/new-expensify/reports-and-expenses/Create-an-Expense#how-to-bulk-upload-multiple-receipts-web-only).

## Who can attach or edit receipts on an expense

Anyone who can see an expense can open its receipt. Who can make changes depends on the expense and the report status.

| Expense or report status | Who can change receipts |
| --- | --- |
| **Unreported** | Only the member who created the expense can attach or replace the primary receipt or add an additional receipt. |
| **Draft** or **Outstanding** | The member who created the expense, the current approver, or a workspace admin can attach or replace the primary receipt or add an additional receipt. |
| **Approved** | Only a workspace admin can attach or replace the primary receipt. |
| **Paid** report | The receipt can't be edited. |
| Personal expense in a one-on-one or group conversation | Only the member who created the expense can attach or replace the primary receipt or add an additional receipt. |

To reopen an approved or paid report so the receipt can be edited, [learn how to unapprove or reopen a report](/articles/new-expensify/reports-and-expenses/Expense-and-Report-Actions).

## How to attach a receipt to an expense

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend**.
2. Select the expense to open it.
3. In the **Receipt** section, select **Add a receipt**.
4. Choose a receipt file from your device, or take a photo of the receipt (mobile only).

## How to replace the primary receipt

Replacing the primary receipt removes the original from the expense. To keep both receipts, use **Add additional receipt** instead.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend**.
2. Select the expense to open it.
3. In the **Receipt** section, select the current receipt image.
4. Select **Replace**.
5. Choose a receipt file from your device, or take a photo of the receipt (mobile only).

![Receipt with replace icon highlighted]({{site.url}}/assets/images/expense_receipt_replace.png){:width="100%"}

## How to add an additional receipt

Use **Add additional receipt** to keep the primary receipt and attach supporting images, such as the back of a paper receipt or an itemized restaurant receipt.

On web:

1. In the navigation tabs on the left, select **Spend**.
2. Select the expense to open it.
3. In the **Receipt** section, hover over the receipt image and select **Add additional receipt**.
4. Choose the additional receipt file from your device.

On mobile:

1. In the navigation tabs on the bottom, select **Spend**.
2. Select the expense to open it.
3. In the **Receipt** section, select **Add additional receipt**.
4. Select **Take photo**, **Choose from gallery**, or **Choose file**.
5. Choose the image or file. If you take a photo, select **Use photo**.

The additional receipt appears as a comment on the expense. Only the primary receipt is included in exports and downloadable reports.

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

You can crop or rotate uploaded or scanned receipt images. Saving the edited image replaces the original receipt image on the expense.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend**.
2. Select the expense to open it.
3. In the **Receipt** section, select the current receipt.
4. Select **Crop** or **Rotate**.
   - To crop, drag the edges or corners to frame the area you want to keep, then select **Save**.
   - To rotate, select **Rotate** as needed. Each selection turns the receipt 90° counterclockwise.

Cropping replaces the original image on the expense. You can crop or rotate uploaded and scanned receipt images. PDF rotation is available on web and mobile web. eReceipts cannot be cropped or rotated.

![Receipt with Crop and Rotate icons highlighted]({{site.url}}/assets/images/expense_receipt_crop-rotate.png){:width="100%"}

# FAQ

## How can I see who added a receipt to an expense?

When someone attaches or replaces a receipt on an existing expense, Expensify posts an “added a receipt” message on the expense that shows who made the change. Expensify also posts a message when someone removes a receipt. Cropping or rotating a receipt, or creating an expense with a receipt already attached, doesn’t post a receipt message.

## How do I troubleshoot a missing receipt?

[Learn how to troubleshoot receipts that are missing from an expense, didn’t arrive by email or text, or are missing from an export](/articles/new-expensify/reports-and-expenses/Find-a-Missing-Receipt-or-Expense).

## What if I added my receipt to a report comment instead of the expense?

Receipts added to report comments stay with the comment. To include a receipt in audits, accounting exports, or report PDFs, attach it as the primary receipt on the expense.

1. Download the receipt from the report comment.
2. Open the expense.
3. If there's no receipt attached, select **Add a receipt** in the **Receipt** section and choose the downloaded file. If there's already a receipt, select **Replace** to make the downloaded file the primary receipt, or **Add additional receipt** to keep it as a supporting image in Expensify.

## Can I use the same receipt for multiple expenses?

Yes. Upload a copy of the receipt file to each expense that needs it.

## Why can’t I see Add additional receipt?

**Add additional receipt** appears when your role and the report status allow you to add a supporting receipt. On web, hover over the receipt image to see the available controls. If you can view the expense, select **Expand** to open the receipt full screen.

## Can I crop or rotate an eReceipt?

No. Expensify supports cropping and rotating uploaded or scanned receipt images, and rotating PDFs in a web browser.

[Learn how to troubleshoot receipts that are missing from an expense, didn’t arrive by email or text, or are missing from an export](/articles/new-expensify/reports-and-expenses/Find-a-Missing-Receipt-or-Expense).

If you see “Receipt upload failed. Save the receipt, or delete the expense and lose it,” select **Save receipt** to download the image to your device. Then recreate the expense and attach the saved receipt. If you select **Delete expense** before saving the receipt, you’ll lose the file.
