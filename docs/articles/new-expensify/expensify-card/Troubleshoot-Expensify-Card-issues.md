---
title: How to Troubleshoot Expensify Card Issues
description: Learn how to fix common problems with your Expensify Card, including declined transactions, card activation issues, and Smart Limit errors.
keywords: [Expensify Card, card declined, Smart Limit, inactive card, pending card, card status, fix this connection, activation issues, card won’t work, workspace admin, cardholder, Wallet, domain limit]
---

You can troubleshoot most Expensify Card issues in just a few steps. This guide walks you through the most common problems — like declined transactions, activation issues, or Smart Limit errors — and shows how to get your card working again.

---

# Who can troubleshoot Expensify Card issues

- **Cardholders** can view their assigned card(s), check activation status, and see their available limit.
- **Workspace Admins** can view and manage all cards on the workspace, adjust card limits, deactivate cards, and monitor the overall workspace limit.

---

# Where to find Expensify Card settings

## Cardholders

On web, select **Account** in the navigation tabs. On mobile, select your profile icon. Then select **Wallet > Expensify Card**.

## Workspace Admins

- **On web:** Go to **Workspaces > [Workspace Name] > Expensify Card** using the navigation tabs on the left.
- **On mobile:** Tap the **menu icon** in the top-left corner, then select **Workspaces > [Workspace Name] > Expensify Card**.

---

# What to check if your Expensify Card is not working

## Expensify Card not activated

To check if your card is active:

On web, select **Account** in the navigation tabs. On mobile, select your profile icon. Then select **Wallet > Expensify Card**.

Then, click on your card. If it hasn’t been activated yet, you’ll see an **Activate physical card** prompt at the bottom of the screen. Follow the steps to complete activation.

## Expensify Card spend limit reached

Each Expensify Card has a spending limit set by your Workspace Admin. If your available limit is too low, your transactions may be declined.

To check your card’s remaining limit:

On web, select **Account** in the navigation tabs. On mobile, select your profile icon. Then select **Wallet > Expensify Card**.

Then, click on your card. Your **remaining limit** is displayed under the image of your Expensify Card. 

## Workspace limit has run out

Every workspace has a shared spend limit that affects all cards. If the workspace runs out of available funds or the bank account becomes [locked](https://help.expensify.com/articles/new-expensify/wallet-and-payments/Unlock-a-Business-Bank-Account), all cards may stop working.

Workspace Admins can check the available limit by going to **Workspaces > [Workspace Name] > Expensify Card**. From there, Workspace Admins can view the current balance, remaining limit, and any warnings related to settlement.

![The Workspace Admin Expensify Card page (Workspaces > [Workspace Name] > Expensify Card) showing remaining limit/balance and the "Settle Balance" button]({{site.url}}/assets/images/Expensify_Card_Settle_Now.png){:width="100%"}

## Transaction declined by a Spend Rule

Your Workspace Admin may have set a Spend Rule on your card that declines transactions based on the merchant, spend category, or amount. Certain categories (such as ATMs and gambling) are also blocked by default on every Expensify Card and cannot be overridden.

To check whether a Spend Rule caused the decline:

On web, select **Account** in the navigation tabs. On mobile, select your profile icon. Then select **Wallet > Expensify Card**.

Then click your card to view its Spend Rule summary. If a Spend Rule is blocking your purchase, contact your Workspace Admin, since only an admin can change the rule. To learn more, [learn about Expensify Card Spend Rules](/articles/new-expensify/expensify-card/Expensify-Card-Spend-Rules).

## What the Pending and Inactive statuses on your Expensify Card in Wallet mean

On web, select **Account** in the navigation tabs. On mobile, select your profile icon. Then select **Wallet**. Under **Cards**, each Expensify Card shows one of these statuses:

- **Active** — The card is ready to use.
- **Pending** — The physical card is waiting to be issued or activated and can't be used for purchases yet.
- **Inactive** — The card is suspended and can't be used for purchases, usually because your Workspace Admin suspended it or set its limit to $0.

A **Pending** status changes to **Active** after your physical card arrives and you activate it. Virtual cards are ready to use as soon as they're issued, so they never show **Pending**.

An **Inactive** Expensify Card is not a broken connection. Your Expensify Card is issued by Expensify rather than imported from a bank, so it has no bank connection to re-authenticate and nothing for you to fix in **Wallet**. To use the card again, contact your Workspace Admin and ask them to reactivate it or restore your limit.

Connection messages such as **Please fix this connection** apply only to personal cards and company cards, which import transactions from a bank. [Learn how to fix a broken personal card connection](/articles/new-expensify/connect-credit-cards/Manage-Personal-Cards).

---

# FAQ

## How do I refresh the limit on my Expensify Card?

There are three types of limits that Workspace Admins can set:

- **Smart Limit:** Spend up to a certain amount before approval is required. This refreshes when the expenses are submitted and approved.
- **Monthly limit:** Spend up to a set amount per month. It refreshes automatically on the first of each month.
- **Fixed amount:** Spend up to a set amount once. This does **not** refresh.

You can view your limit type below your spending limit when viewing your card.

## Can one issue affect all Expensify Cards in a workspace?

Yes. If the workspace limit runs out or a bank account becomes locked due to a failed settlement, all cards in the workspace may be paused temporarily.

## How does a Workspace Admin check for workspace-level problems affecting Expensify Cards? 

Workspace Admins can check the workspace limit at **Workspaces > [Workspace Name] > Expensify Card**, under **Remaining limit**.
To check for bank account issues, navigate to **Workspaces > [Workspace Name] > Bank Account**, then click the **Fix** button next to any locked account.


## How does a Workspace Admin refresh the workspace’s Expensify Card limit?

The workspace limit refreshes automatically after the workspace's regular Expensify Card settlement. If your workspace uses monthly settlement, you can settle all or part of the balance early:

1. Select **Workspaces > [workspace name] > Expensify Card**.
2. Select **Settle balance**.
3. Choose **Settle current balance** to settle the full balance, or **Settle partial balance** and enter an amount in the **Amount** field.
4. Select **Settle balance**. For a partial settlement, review the amount, which is rounded up to match whole transactions, then select **Confirm**.
5. Once the settlement clears, the settled amount is added back to the workspace's remaining limit.

</div>

