---
title: Assign Company Cards
description: Learn how to assign company cards to members in your workspace using the Company cards page.
keywords: [New Expensify, assign company cards, Expensify card assignment, workspace company cards, assign card to employee, copilot assign card, delegate assign card, card admin]
internalScope: Audience is workspace admins, card admins, and their Copilots. Covers assigning company cards to members in New Expensify, does not cover initial connection or troubleshooting connection issues.
order: 1
---

# Assign Company Cards

Assigning company cards links company cards to workspace members so their transactions are automatically imported into their account for expense tracking.

---

## Who can assign company cards

Workspace admins, card admins, and their copilots can assign company cards after a company card feed is connected.

If you haven’t set up a company card feed yet, learn how to set one up:

- [Learn how to set up a direct connection for company cards](/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Direct-Connection-for-Company-Cards).
- [Learn how to set up a commercial feed for company cards](/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards).
- [Learn how to import company card transactions from a spreadsheet](/articles/new-expensify/connect-credit-cards/connect-company-cards/Import-Company-Card-Transactions-From-a-Spreadsheet).

---

## How to assign company cards

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Company cards**.
3. Select the card connection name.
4. Select **Assign card** on the card you want to assign.
5. Enter the assignee's name, email address, or phone number.
6. If needed, update the **Transaction start date** to choose the date from which Expensify starts importing transactions for the card.
7. Select **Assign card** to finalize the assignment.

![Company cards page showing list of cards for assignment]({{site.url}}/assets/images/company-cards-assign-cards.png){:width="100%"}

---

## What happens after you assign company cards

- Posted transactions from the assigned card import automatically into the member's account as expenses.
- Pending transactions also import for cards connected through Plaid, American Express direct, and Chase direct, and are marked as pending until they post. [Learn which connections import pending transactions](/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Direct-Connection-for-Company-Cards#do-pending-transactions-import-from-a-direct-connection).
- Expensify imports transactions from the **Transaction start date** onward.
- The imported company card expenses are added to reports and submitted according to workspace rules.

---

# FAQ

## Can I assign a company card to someone who is not a member of the workspace?

Only workspace members can have company cards assigned to them, so it depends on your role:

- **Workspace admins** can enter any name, email address, or phone number. If the assignee is not yet a workspace member, you can invite them while assigning the card.
- **Card admins** can only assign company cards to people who are already workspace members. If you search for someone who is not a member, no result appears and you cannot invite them from the assignment flow. Ask a workspace admin to invite the person to the workspace first, then assign the card.

## Can I assign multiple company cards to one member?

Yes. A member can have multiple company cards assigned. Each card’s transactions will be automatically imported into their account.

## Can members unassign their own company cards?

No. Only workspace admins, card admins, and their Copilots can assign or reassign company cards.

## Can I change the transaction start date on an assigned card?

Yes. You can update the **Transaction start date** at any time from the assigned card's details. To update several cards at once, select the assigned cards on the **Company cards** page, then select **Update transaction start date** from the selection bar. The **Transaction start date** determines the date from which Expensify imports transactions for the card.

## Can I set the transaction start date to a future date?

Yes. The **Transaction start date** can be set to a past or future date. If you choose a future date, Expensify begins importing transactions for the card from that date onward.
