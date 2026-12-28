---
title: Configure DualEntry
description: Learn how to configure DualEntry import, export, and advanced sync settings in Expensify.
keywords: [New Expensify, DualEntry configuration, DualEntry import, DualEntry export, DualEntry advanced sync, DualEntry vendor bills]
internalScope: Audience is Workspace Admins configuring an existing DualEntry connection. Covers import, export, advanced settings and auto-sync. Does not cover the initial connection or API-key setup.
order: 2
---

# Configure DualEntry

Configure how Expensify imports accounting data from DualEntry and exports expenses back to your accounting system.

If you haven't connected DualEntry yet, learn how to [connect to DualEntry](/articles/new-expensify/connections/accounting/dualentry/Connect-to-DualEntry).

Once configured, you can:

- Import categories, tags, and tax rates from DualEntry.
- Export out-of-pocket and card expenses.
- Automatically sync reports, reimbursements, and settlements.

---

## Where to find DualEntry configuration settings

Each Workspace has its own DualEntry integration. To view or update the configuration settings:

1. In the navigation tabs (on the left on web, on the bottom on mobile) go to **Workspaces > [workspace name]**.
2. Select **Connections**, then select **Configure** next to DualEntry.
3. Select **Import**, **Export**, or **Advanced**.

---

## How to configure DualEntry import settings

Import settings control which accounting data is imported from DualEntry into Expensify.

On the DualEntry integration, choose **Import** to configure:

- **Chart of accounts** – Imports active expense (including cost of goods sold), current asset, fixed asset, and other income accounts as categories. This setting is always enabled.
- **Enable newly imported accounts** – Choose whether newly imported accounts arrive as enabled or disabled categories. This defaults to off, so new accounts import as disabled categories.
- **Classifications** – Choose which DualEntry classifications to import as tags. Each available classification can be enabled independently, and all classifications are off by default.
- **Tax rates** – Import active VAT or GST rates from DualEntry. This option only appears when tax rates are available in DualEntry, and is off by default.


---

## How to configure DualEntry export settings

Export settings determine how Expensify sends data to DualEntry.

On the DualEntry integration, choose **Export** and configure:

- **Preferred exporter** – Assign the Workspace Admin to automatically receive reports to export.
- **Export reimbursable expenses as** – Reimbursable expenses export as vendor bills.
- **Vendor bill date** – Choose whether exports use the date of the last expense, the export date, or the submitted date.
- **Export out-of-pocket expenses as** – Out-of-pocket expenses export as vendor bills.
- **Export company card expenses as** – Company card and Expensify Card expenses export as direct expenses.
- **Default vendor for all company cards** – Select the vendor used when an export can't be matched to a vendor automatically.
- **Company card account** – Select the DualEntry account used for company card expenses.
- **Configure exporting to multiple accounts** – Configure different DualEntry accounts for individual card programs or cards. This setting is off by default.

When **Configure exporting to multiple accounts** is enabled:

- **Card program account** lets you override the workspace **Company card account** for individual card programs.
- **Per-card account** lets you override the card program account for an individual card.

An individual card uses its per-card account when one is configured. Otherwise, it uses its card program account. If the card program doesn't have an account override, it uses the workspace **Company card account**.

You can also change an individual company card's DualEntry export account from its card details.

To review or change the vendor on an individual expense before it exports, learn how to [manage vendor matching for DualEntry](/articles/new-expensify/connections/accounting/dualentry/Manage-Vendor-Matching-for-DualEntry).

---

## How to configure DualEntry advanced settings

Advanced settings control sync frequency, reimbursement, and settlement automation.

On the DualEntry integration, choose **Advanced** to configure:

- **Auto-sync** – Automatically sync Expensify and DualEntry every day and export eligible reports automatically. Auto-sync is enabled after the first successful sync unless an admin previously changed the setting.
- **Export method** – Choose when reports are exported automatically. This option is only available when auto-sync is enabled and defaults to **Accrual**.
  - **Accrual** exports out-of-pocket expenses after final approval.
  - **Cash** exports out-of-pocket expenses after they are paid.
- **Auto-create vendors** – Automatically create a vendor in DualEntry using the report submitter's name and email when no matching vendor exists during a reimbursable export. This is disabled by default.
- **Sync reimbursed reports** – Automatically create bill payments in DualEntry when exported out-of-pocket reports are reimbursed in Expensify. This is enabled by default.
- **Bill payment account** – Select the DualEntry bank account used for bill payments. Expensify automatically selects an eligible bank account when possible.
- **DualEntry currency conversion fee account** – Select the expense account where currency conversion fees are recorded. This setting appears when **Sync reimbursed reports** is enabled, you reimburse through Expensify, and a business bank account is connected. When **Workspaces > [workspace name] > Workflows > Payments > Currency conversion fees** is set to **Company pays**, a cross-border reimbursement exports an additional journal entry for the conversion cost to this account, alongside the bill payment. This account must be selected for the journal entry to export.
- **Sync Expensify Card settlements** – Automatically sync Expensify Card settlement payments to DualEntry. This setting appears when Expensify Cards are enabled for the workspace.
- **Expensify Card settlement account** – Select the active USD bank account used for Expensify Card settlements.
- **Sync Consolidated Travel Billing settlements** – Automatically sync Consolidated Travel Billing settlement payments to DualEntry. This setting appears when Consolidated Travel Billing is enabled.
- **Consolidated Travel Billing settlement account** – Select the account used for Consolidated Travel Billing settlements.
- **Consolidated Travel Billing payable account** – Select the payable account used for Consolidated Travel Billing settlements.

---

# FAQ

## Which DualEntry accounts import as categories?

Only active expense (including cost of goods sold), current asset, fixed asset, and other income accounts from your DualEntry chart of accounts import as categories.

The initial chart of accounts arrives enabled. After that, **Enable newly imported accounts** determines whether newly imported accounts arrive as enabled or disabled categories.

## Why did my report fail to export to DualEntry?

Out-of-pocket expenses export as vendor bills matched to the report submitter's email. If no DualEntry vendor matches that email and **Auto-create vendors** is disabled, the export fails. Create a vendor with the submitter's email in DualEntry, or enable **Auto-create vendors** under **Advanced**.

## Which DualEntry account does a company card use?

By default, company card and Expensify Card expenses use the workspace **Company card account**.

If **Configure exporting to multiple accounts** is enabled, a card can instead use a card program account or a per-card account. Per-card settings take precedence over the card program account, and the card program account takes precedence over the workspace **Company card account**.

## Do I need a bill payment or settlement account?

A bill payment account is required only when **Sync reimbursed reports** is enabled. A settlement account is required only when **Sync Expensify Card settlements** or **Sync Consolidated Travel Billing settlements** is enabled.
