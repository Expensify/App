---
title: Find a Missing Receipt or Expense
description: Find a missing expense or receipt in Expensify, troubleshoot company card spreadsheet processing delays, and learn what to do if resetting filters doesn’t help.
keywords: [missing expense, expense not showing, missing receipt, receipt not showing, emailed receipt missing, texted receipt missing, receipt attachment, receipt scan failed, receipt missing details, receipt replaced, receipt missing from export, receipt missing from PDF, company card spreadsheet, spreadsheet import delay, transactions processing, card assignment, filters reset, expense still missing, contact Concierge]
internalScope: Audience is members and approvers looking for a missing expense or receipt. Covers checking the account and search filters, company card spreadsheet processing delays and card assignment, contacting Concierge after unsuccessful filter checks, checking sender details, finding recent expenses and receipt attachments, recovering failed receipt scans, using a downloaded attachment as a primary receipt, and checking why a receipt or expense is missing from an export. Does not cover configuring receipt rules or changing report approval or payment status.
---

# Find a Missing Receipt or Expense

## What to check when an expense is missing

If you’ve already checked your account and search filters, skip to [What if I’ve already checked my filters?](#what-if-ive-already-checked-my-filters).

1. Confirm you’re signed in to the account where you expect the expense to appear.
2. Open **Spend > Expenses**, then select **Filters > Reset** to remove existing filters. Clear any search text, then search again using the merchant, amount, or approximate date.
3. If the expense came from a company card spreadsheet upload, ask your workspace admin to confirm that the file includes the transaction and that the card is assigned to your account.

## Why aren’t expenses from a company card spreadsheet showing yet?

Expenses may not appear immediately after a spreadsheet upload or card assignment while the transactions are processing. Allow time for processing, then check again. Changing search filters won’t make transactions that are still processing appear.

Your workspace admin can follow [Import Company Card Transactions From a Spreadsheet](/articles/new-expensify/connect-credit-cards/connect-company-cards/Import-Company-Card-Transactions-From-a-Spreadsheet) to review the import and assignment steps.

## What if I’ve already checked my filters?

If the expense is still missing, contact Concierge in the app or email concierge@expensify.com. Explain that you’ve already checked your account and reset your filters, and include:

- The expected merchant, amount, currency, and transaction date.
- How the expense was added, such as a receipt scan or card import.
- For a spreadsheet import, the workspace and card feed names, approximately when the file was uploaded, and whether your admin confirmed the card assignment.
- Any error message you received.

If you’re already chatting with Concierge, share these details in the same conversation so troubleshooting can continue from the checks you’ve completed.

## How receipts are added to expenses

When you scan, email, or text a receipt to Expensify, it can create a new expense with that file as the primary receipt. If you use **Add additional receipt** on an existing expense, the file appears in the comments on that expense.

## How to check your account and find recently added expenses

Confirm you’re signed in to the Expensify account where you expected the receipt to appear. If you sent it by email or text, check that the email address or phone number you sent it from appears in **Account > Profile** under **Contact methods**.

If you added the receipt recently, open **Home** and check **Recently added** for the expense. Select any recently added expense to open it.

![Home page with Recently added highlighted]({{site.url}}/assets/images/home_recently-added.png){:width="100%"}

## How to find a primary receipt

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses**.
2. Select **Filters**.
3. In **Describe your search**, enter any details you remember, such as the merchant, amount, or approximate date. Concierge uses your description to apply search filters.
4. Select **Apply**.
5. In the search results, select a thumbnail in the **Receipt** column to open the primary receipt.

To narrow your results, select **Filters** and add more criteria. To start over, select **Reset**. [Learn how to use search operators to filter expenses](/articles/new-expensify/reports-and-expenses/Use-Search-Operators-to-Filter-and-Analyze).

![Spend page with filters exposed and Describe your search filled in]({{site.url}}/assets/images/spend_filters_describe-your-search.png){:width="100%"}

## How to find a receipt added as an attachment

If you know which expense you added the receipt to, open it and check the comments. If you’re unsure where you uploaded it, search for attachments you added.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses**.
2. Select **Filters** and set **Type** to **Chat**, **Has** to **Attachment**, and **From** to your name.
3. Select **Apply** and review the matching attachments for your receipt.

![Expenses page with filters set to Chats, has:attachment, from:me]({{site.url}}/assets/images/expenses_filters-chats-attachment.png){:width="100%"}

## How to use an attached receipt as a primary receipt

On the receipt attachment, select **More (⋮)** to download it to your device. Then choose where to use it:

- **On the same expense:** [Attach the downloaded file as the primary receipt](/articles/new-expensify/reports-and-expenses/Attach-and-edit-receipts-on-expenses#how-to-attach-a-primary-receipt-to-an-expense). If the expense already has a primary receipt, [replace it with the downloaded file](/articles/new-expensify/reports-and-expenses/Attach-and-edit-receipts-on-expenses#how-to-replace-the-primary-receipt-on-an-expense).
- **On a new expense:** Use the downloaded file to [create an expense from a receipt](/articles/new-expensify/reports-and-expenses/Create-an-Expense).
  
## How to find and fix a failed receipt scan

If Concierge couldn’t read the details it needed to create an expense, you may have a message about the receipt in your **Inbox**.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Inbox**, then search for `receipt missing details`.
2. Open the matching result for your receipt.
3. Enter the missing expense details manually.

# FAQ

## What if I still can’t find the receipt?

If you found the expense but the original receipt is missing, check its comments for messages such as “removed a receipt” or “added a receipt.” These can help you tell whether the original was removed or another receipt was attached.

## Why is the receipt visible in Expensify but missing from an export?

Exports and downloadable reports include only the primary receipt. If you used **Add additional receipt**, you can still open the file from the comments on the expense.

If the entire expense is missing from the export, check that it’s on the report you exported.

## What should I do if I lost the original receipt?

Ask your workspace admin or approver what your company accepts in place of the original. For example, they may ask for a card statement and an explanation in the comments on the expense.
