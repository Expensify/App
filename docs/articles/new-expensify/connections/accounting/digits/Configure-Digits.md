---
title: Configure Digits
description: Learn how to configure Digits import, export, and advanced sync settings in Expensify, including auto-sync, bill payments, settlements, and exporting company cards to multiple Digits accounts.
keywords: [New Expensify, Digits configuration, Digits import, Digits export, Digits advanced settings, Digits vendor bills, Digits transactions, Digits auto-sync, Digits export method, Digits settlements, Digits bill payment account, Digits card program account, Digits per-card account, workspace admin]
internalScope: Audience is workspace admins configuring an existing Digits connection. Covers import, export, advanced sync and settlement, and multiple card account export settings. Does not cover the initial connection or exporting individual reports.
order: 2
---

# Configure Digits

Configure how Expensify imports accounting data from Digits and exports expenses back to Digits.

If you haven't connected Digits yet, learn how to [connect to Digits](/articles/new-expensify/connections/accounting/digits/Connect-to-Digits).

Once configured, you can:

- Import your chart of accounts as categories and departments as tags.
- Export reimbursable expenses as vendor bills and company card expenses as transactions.
- Send company card expenses to different Digits accounts by card program or by card.
- Sync reports, bill payments, and settlements automatically.

---

## Where to find Digits configuration settings

Each workspace has its own Digits connection. To view or update its settings:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Configure** next to Digits.
3. Select **Import**, **Export**, or **Advanced**.

---

## How to configure Digits import settings

Import settings control which coding data Expensify imports from Digits.

On the Digits connection, select **Import** to configure:

- **Chart of accounts** imports your active Digits accounts as categories. This setting is always on.
- **Enable newly imported accounts** controls whether accounts added in Digits after the first sync arrive as enabled categories. This setting is off by default.
- **Departments** imports your active Digits departments as a tag list named **Department**. It's listed under **All Digits dimensions import as tags** and is off by default.

---

## How to configure Digits export settings

Export settings control how Expensify sends reports to Digits.

On the Digits connection, select **Export** to configure:

- **Preferred exporter** is the workspace admin who receives reports to export. The workspace owner is selected by default.
- **Export reimbursable expenses as** is always **Vendor bills**. Each vendor bill goes to the Digits vendor whose email matches the report submitter's email.
- **Vendor bill date** sets the date on vendor bills. Choose **Date of last expense**, **Export date**, or **Submitted date**. **Date of last expense** is selected by default.
- **Export company card expenses as** is always **Transactions**. Each transaction uses the expense date.
- **Default vendor for all company cards** is the Digits vendor used for company card expenses that don't have a vendor.
- **Company card account** is the Digits credit card or bank account that company card expenses post to. Until you choose one, Expensify uses your first active Digits credit card account.
- **Configure exporting to multiple accounts** sends different card programs or individual cards to different Digits accounts. This setting is off by default.

If a company card expense has no vendor and you haven't chosen a **Default vendor for all company cards**, Expensify uses a vendor named **Credit Card Misc**, and creates it in Digits if it doesn't exist.

---

## How to configure Digits advanced settings

Advanced settings control automatic syncing, bill payments, and settlements.

On the Digits connection, select **Advanced** to configure:

- **Auto-sync** syncs Digits and Expensify every day and exports reports automatically. Expensify enables it after the first successful sync.
- **Export method** sets when reports export automatically. It only appears when **Auto-sync** is on.
  - **Accrual** exports out-of-pocket expenses when they're final approved. This is the default.
  - **Cash** exports out-of-pocket expenses when they're paid.
- **Sync reimbursed reports** creates a bill payment in Digits for the exported vendor bill once the report is paid via ACH or marked as paid. Choose the **Bill payment account** the payment comes from. This setting is on by default.
- **Sync Expensify Card settlements** creates Expensify Card settlement payments in Digits. Choose the **Expensify Card settlement account** the settlement is paid from. This option only appears when the Expensify Card is set up on the workspace.
- **Sync Consolidated Travel Billing settlements** creates Consolidated Travel Billing settlement payments in Digits. Choose a **Consolidated Travel Billing settlement account** and a **Consolidated Travel Billing payable account**. This option only appears when Consolidated Travel Billing is enabled.

Company card expenses export when the report is final approved, whichever export method you choose. If **Payments** is disabled on the workspace's **Workflows** page, **Cash** also exports out-of-pocket expenses when the report is final approved.

Until you choose a **Bill payment account** or a settlement account, Expensify uses your first active Digits bank account. The **Consolidated Travel Billing payable account** has no default, so travel settlements don't sync until you choose one.

---

## How to export company card expenses to multiple Digits accounts

If you track card spend in more than one Digits account, you can send each card program or individual card to its own account instead of the **Company card account**.

1. On the Digits connection, select **Export**.
2. Enable **Configure exporting to multiple accounts**. It's disabled by default.
3. Select **Card program account**, choose a card program, and then choose its Digits account.
4. Select **Per-card account**, choose a card program and a card, and then choose the card's Digits account.

Until you choose any accounts, these rows show **All programs use default account** and **All cards use program accounts**.

When Expensify exports a company card expense, it uses the card's account first. If the card has no account set, Expensify uses its card program's account. If neither is set, Expensify uses the **Company card account**.

To remove an account you chose, select the option that starts with **Default -** in the account list. A card then follows its card program's account, and a card program follows the **Company card account**.

You can also change a card's account on its card details page. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Company cards**, select the card, and under **Accounting** select **Exports to [account name]**.

An account the card inherits shows **(default)**. You need permission to manage company cards to change it.

If you disable **Configure exporting to multiple accounts**, Expensify keeps the accounts you chose but stops using them, and company card expenses export to the **Company card account** again.

**Note:** **Configure exporting to multiple accounts** only appears when the workspace has at least one assigned company card.

---

# FAQ

## Which Digits accounts import as categories?

Active Digits accounts of these types import as categories: expenses, cost of goods sold, other expenses, other current assets, prepaid expenses, fixed assets, and other long-term liabilities.

## Why are new Digits accounts disabled as categories?

**Enable newly imported accounts** is off by default, so accounts added in Digits after the first sync arrive as disabled categories. Enable the setting on the **Import** page, or enable the categories yourself.

## When does a bill payment show up in Digits?

Expensify creates the bill payment during the next Digits sync after the report is paid via ACH or marked as paid. With **Auto-sync** on, that happens within a day. To create it sooner, select **More (⋮) > Sync now** on the Digits connection.

Reports you marked as exported don't get a bill payment, because Expensify didn't create a vendor bill for them in Digits.

## Why do I see **Settlements won't sync until you choose** on the Advanced page?

A settlement sync is on, but Expensify can't find one of the accounts it needs. Choose the account named in the message. Expensify Card settlements also need a **Company card account** on the **Export** page.

## Why can't I enable **Sync Expensify Card settlements**?

Another accounting connection may already sync Expensify Card settlements for this workspace. Disable settlement syncing in that connection first, then try again.

## Does the first settlement sync include older settlements?

No. The first settlement sync only records where to start, so only later settlements sync to Digits.

## What happens when an automatic Digits sync fails?

The Digits connection shows the error on the **Connections** page, and Expensify posts a message for the preferred exporter in the #admins room. Fix the issue, then select **More (⋮) > Sync now** on the Digits connection.
