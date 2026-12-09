---
title: Attach and edit receipts on expenses
description: Learn how to properly attach, verify, and troubleshoot receipts on expenses in New Expensify for audits and accounting.
keywords: [New Expensify, attach receipt, verify receipt, missing receipt, expense attachments, audit trail, receipt not showing, crop receipt, rotate receipt, trim receipt, receipt upload failed, receipt upload error, save receipt, delete expense, ereceipt, ereceipts, e-receipt, electronic receipt, digital receipt, auto-generated receipt, add additional receipt, who can add a receipt, add additional receipt icon missing, expand receipt, receipt on approved report, add receipt after approval, admin add receipt approved expense, added a receipt, receipt system message, receipt history, who added a receipt]
internalScope: Audience is Expensify members and workspace admins. Covers attaching, replacing, cropping, and translating receipts on expenses, the system message posted when a receipt is added, who is allowed to add a receipt versus only view one, and the workspace admin exception that allows attaching or replacing a receipt on an approved report. Does not cover SmartScan configuration or receipt forwarding via email.
---

Make sure your receipts are attached correctly to individual expenses for audit and accounting compliance. This guide explains how to attach, verify, and troubleshoot receipts in New Expensify — and when to use report comments for additional documentation.

# How to Attach and Verify Receipts on Expenses

## Who can attach receipts to an expense
- **Attach, replace, or add an additional receipt**: The member who created the expense, a Workspace Admin, or the current approver. 
- **Open a receipt to view it**: Anyone who can see the expense, including members who cannot edit it.
- **Attach or replace a receipt on an Approved report**: Only a Workspace Admin. The member who created the expense and the approver must have the report unapproved first (see below).
- **Delete a receipt on an Approved report, or change any receipt on a Paid report**: Requires the report to be unapproved first (see below).

On an expense in a personal chat, such as a 1:1 or group conversation, only the member who created the expense can attach, replace, or add a receipt. Everyone else in the conversation can still open the receipt to view it.

---

## Where to Attach Receipts for Audits and Exports

Receipts must be attached **directly to the expense** to be visible in:
- Audit trails
- Accounting exports
- PDF reports

Attaching receipts in the report comment thread does **not** link them to any expense and will not meet audit or export requirements.

---

## How to Attach a Receipt to an Expense

**On web:**
1. Open the expense. 
2. Click the green **+** on the receipt icon.
3. Click **Choose file** to add the receipt image file. 

**On mobile:**
1. Open the expense. 
2. Click the green **+** on the receipt icon.
3. Take a photo or upload a file from your device image gallery.

## How to replace an existing receipt

1. Open the expense and click on the receipt image.
2. Click **Replace**.
3. Take a photo or upload a receipt image file from your device.

## How to crop a receipt image

You can crop a receipt image to remove unnecessary areas or focus on specific details.

1. Open the expense and click on the receipt image.
2. Click **Crop**.
3. Drag the corners or edges of the crop rectangle to select the area you want to keep.
4. Click **Save**.

The cropped image will replace the original receipt on the expense.

## How to rotate a receipt

You can rotate a receipt to correct its orientation. Rotation is available for uploaded or scanned image receipts and for PDF receipts on web or mobile web. PDF rotation is not available in the native mobile app.

1. Open the expense and click on the receipt image or PDF.
2. Click **Rotate**.
3. Each click rotates the receipt 90° counter-clockwise.

## How to translate a receipt

Receipt translation is available in beta to eligible reviewers on Collect and Control workspaces, including workspace admins and report approvers. Your account must have access to the beta; creating an expense alone does not grant access to translation.

1. Open the expense and select its receipt.
2. Select **Translate** to view the receipt in your preferred app language.
3. Select **View original** to return to the original receipt.

AI can make mistakes, so double-check the original receipt. Translating does not replace the original receipt. New translations require an internet connection, and generated distance and per diem receipts cannot be translated.

---

## What system message appears when you add a receipt to an expense

When you attach a receipt to an existing expense, or click **Replace** to swap in a different receipt, Expensify posts an "added a receipt" system message in the expense. The message shows who added the receipt, so the expense keeps an audit trail of receipt changes. Removing a receipt also posts a system message in the expense.

Cropping or rotating a receipt doesn't post a system message. An expense created with a receipt, such as a SmartScan expense, doesn't get an "added a receipt" message either.

---

## How to Add Additional Receipts to an Expense

Each expense has one primary receipt, but you can attach additional receipt images directly on the expense for situations where multiple receipts are needed — for example, the front and back of a paper receipt, or both the credit card slip and the itemized breakdown.

The **Add additional receipt** icon is only shown to members who can edit the expense: the member who created it, a workspace admin, or the current approver. Members who cannot edit the expense can still select the **Expand** icon to view the receipt full screen. Eligible reviewers can also use **Translate**.

**On web:**

1. In the navigation tabs on the left, click **Spend**.
2. Click on the expense you want to add an additional receipt to. 
3. Hover over the receipt image.
4. Click the **Add additional receipt** icon in the upper right corner of the image.
5. Choose a receipt image to upload. 

**On mobile:**

1. In the navigation tabs on the bottom, tap **Spend**.
2. Tap the expense you want to add an additional receipt to. 
3. Tap the **Add additional receipt** icon in the upper right corner of the image.
4. Take a photo or choose a file from your device.

**Note:** Only the first (primary) receipt image is included in exports or downloadable reports. Additional receipt images are visible within Expensify on the expense itself.

---

## How to Fix a Missing or Misplaced Receipt

If a receipt was added to the report comments instead of the expense:

1. Download the file from the comment.
2. Open the relevant expense. 
3. Click the green **+** on the receipt icon.
4. Click **Choose file** to add the receipt image file. 

---

## How to attach or replace a receipt on an Approved report

Workspace Admins can attach a missing receipt or replace an existing one on an expense in an Approved report, without unapproving it first. Use this when a receipt is missing or incorrect and you do not want to send the report back through approval.

**To attach a receipt to an expense that has none:**

1. Open the Approved report and select the expense.
2. Click **Add a receipt**.
3. Choose a receipt image file from your device.

**To replace a receipt that is already attached:**

1. Open the Approved report and select the expense.
2. Click the receipt image.
3. Click **Replace**.
4. Take a photo or upload a receipt image file from your device.

**Note:** This applies to Workspace Admins only. The member who created the expense and the approver still need the report unapproved first. Deleting a receipt is not available on an Approved report, and no receipt changes are possible on a Paid report.

---

## How to Edit Receipts in Approved or Paid Reports

Apart from a Workspace Admin attaching or replacing a receipt, Approved and Paid reports are locked for editing. To make other changes:

1. Open the report.
2. Click **More > Cancel payment** (if Paid).
3. Then click **More > Unapprove**.
4. The member can then click **More > Undo Submit**.
5. Now the expense and receipt can be updated.

**Cancel payment** is only offered to the report’s **Payer**, or — on a workspace that tracks payments made elsewhere — to a member with edit access to the **Payments** section of **Workflows**. Learn more about [who can cancel a payment on a report](articles/new-expensify/reports-and-expenses/Expense-and-Report-Actions#who-can-cancel-a-payment-on-a-report).

**Note:** If the report was exported to accounting, delete the export before resubmitting.

---

# FAQ

## Why isn’t my receipt showing on the expense?
It was likely uploaded in the report comments. Receipts must be attached directly to the expense to appear properly.

## Can I see who added a receipt to an expense?
Yes. When someone attaches or replaces a receipt on an existing expense, Expensify posts an "added a receipt" system message in the expense showing who made the change. Cropping or rotating a receipt doesn't post a message.

## Can I attach one receipt to multiple expenses?
No. Each expense must have its own receipt. You can upload the same file more than once if needed.

## Can someone else upload a receipt to my expense?
Only the member who created the expense, a Workspace Admin, or the current approver can attach a receipt to an expense. Other members who can see the expense can open the receipt to view it, but they cannot add to it.

## Can a receipt be added to an expense after the report is approved?
Yes, but only by a Workspace Admin. A Workspace Admin can attach a missing receipt or replace an existing one on an Approved report without unapproving it. Everyone else needs the report unapproved first.

## Can a Workspace Admin delete a receipt on an Approved report?
No. A Workspace Admin can attach or replace a receipt on an Approved report, but deleting one requires the report to be unapproved first.

## Why can’t I see the Add additional receipt icon on an expense?
The **Add additional receipt** icon is only shown to members who can edit the expense. You will not see it if you did not create the expense and you are not a Workspace Admin or the current approver. The **Expand** icon stays available so you can still open the receipt and view it.

## Will additional receipt images appear in exports or downloadable reports?

When expenses are exported or downloaded (for example, through an accounting integration, CSV export, or downloadable report), only the primary receipt image is included. Additional receipt images can still be viewed directly in Expensify.

## Can I crop or rotate an eReceipt?

No. eReceipts cannot be cropped or rotated. The **Crop** button is available for uploaded or scanned image receipts only. The **Rotate** button is available for image receipts and PDF receipts on web or mobile web. PDF rotation is not available in the native mobile app.

## What should I do if my receipt upload fails?

If the upload fails (for example, due to a lost network connection), you'll see the message "Receipt upload failed. Save the receipt, or delete the expense and lose it." with two options:

- **Save receipt** — downloads the receipt image to your device so you don't lose it. You can then re-create the expense and attach the saved receipt.
- **Delete expense** — removes the failed expense entirely. The receipt will be lost if you haven't saved it first.

## Can I attach both the card and itemized restaurant receipts?
Yes. Attach the **card receipt** as the primary receipt on the expense, then use **Add additional receipt** to attach the **itemized receipt** directly on the same expense.
