---
title: Find a Missing Receipt or Expense
description: Find a missing expense or receipt in Expensify, check whether a receipt scan failed, or find out why a receipt is missing from an export.
keywords: [missing expense, expense not showing, missing receipt, receipt not showing, emailed receipt missing, texted receipt missing, receipt attachment, receipt scan failed, receipt missing details, receipt replaced, receipt missing from export, receipt missing from PDF]
internalScope: Audience is members and approvers looking for a missing expense or receipt. Covers checking the account and sender details, finding recent expenses and receipt attachments, recovering failed receipt scans, using a downloaded attachment as a primary receipt, and checking why a receipt or expense is missing from an export. Does not cover configuring receipt rules or changing report approval or payment status.
---

# Find a Missing Receipt or Expense

When you scan, email, or text a receipt to Expensify, it can create a new expense with that file as the primary receipt. If you use **Add additional receipt** on an existing expense, the file appears in the comments on that expense.

## How to check your account and find recently added expenses

Confirm you’re signed in to the Expensify account where you expected the receipt to appear. If you sent it by email or text, check that the email address or phone number you sent it from appears in **Account > Profile** under **Contact methods**.

If you added the receipt recently, open **Home** and check **Recently added** for the expense. Select any recently added expense to open it.

![Home page with Recently added highlighted]({{site.url}}/assets/images/home_recently-added.png){:width="100%"}

## How to find a primary receipt

Clear unexpected filters before narrowing your search:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Expenses**.
2. Select **X** in the search field to clear keyword text. Select **Reset** on web, or **Filters > Reset** on mobile, to clear filters.
3. Select **Filters**. In **Describe your search**, enter any details you remember, such as the merchant, amount, or approximate date. Concierge uses your description to apply search filters.
4. Select **Apply** and review the matching expenses.
5. Open the expense or select its thumbnail in the **Receipt** column to view the primary receipt.

To narrow your results, select **Filters** and add more criteria. In a saved search, **Reset** restores the saved filters rather than clearing them. Return to **Spend > Expenses** to start over. For general search instructions, see [Getting Started with the Spend Page](/articles/new-expensify/reports-and-expenses/Getting-Started-with-the-Spend-Page#how-to-search-expenses-and-reports).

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
