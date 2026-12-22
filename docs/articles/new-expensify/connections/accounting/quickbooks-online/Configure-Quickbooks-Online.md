---
title: Configure QuickBooks Online
description: Configure your QuickBooks Online connection with Expensify.
keywords: [New Expensify, QuickBooks Online, Expensify integration, accounting settings, import settings, export settings]
---


Connecting QuickBooks Online to Expensify helps streamline expense tracking and financial reporting for admins and employees. This guide walks you through how to configure import, export, and advanced settings for the QuickBooks Online integration.

---

# Step 1: Configure Import Settings

To choose how data is imported from QuickBooks Online to Expensify:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**
2. Select **Configure** next to QuickBooks Online
3. Select **Import**
4. Review and adjust each of the following:

- **Chart of accounts**: Automatically imported as categories. This setting cannot be changed.
- **Classes**: Import as tags to allow expense-level coding.
- **Customers/Projects**: Import as tags for expense-level coding.
- **Locations**: Import as tags or report fields.
  - Note: If you export using the Vendor bill or Check options, then locations must be imported as report fields, which are only available on the [**Control** plan](/articles/new-expensify/billing-and-subscriptions/explore-plans-subscriptions-and-pricing/Compare-Collect-and-Control-Plans#common-feature-differences-between-collect-and-control). When locations are imported as tags, the Vendor bill and Check export options are unavailable.
- **Taxes**: Import tax rates and defaults.
- **Vendors**: When Credit card or Debit card is selected as the company card export type, vendor records are imported from QuickBooks Online and shown in a **Vendors** tab in workspace settings. Learn how vendors are imported, matched, and exported in [QuickBooks Online Vendor Matching](/articles/new-expensify/connections/accounting/quickbooks-online/Manage-Vendor-Matching-for-QuickBooks-Online).

## How to Turn Imported Accounts and Tags Off

- Use the toggle on each row to disable individual items
- To disable multiple items at once, select them using checkboxes and click **Disable** at the top

---

# Step 2: Configure Export Settings

To choose how data is exported from Expensify to QuickBooks Online:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**
2. Select **Configure** next to QuickBooks Online
3. Select **Export**
4. Configure the following settings:

- **Preferred exporter**: Select a workspace admin for automatic exports
- **Export date**: Choose from:
  - Date of last expense
  - Submitted date
  - Export date
- **Export out-of-pocket expenses as**:
  - Check
  - Vendor bill
  - Journal entry
    - If **tax is not enabled**, you must select an **Accounts Payable (AP)** account
    - If **tax is enabled**, journal entry exports will not be allowed. You must use check or vendor bill
- **Invoices**: Choose the QuickBooks invoice account to use
- **Export company card expenses as**:
  - Credit card (default)
  - Debit card
    - For both Credit card and Debit card, optionally select a **Default vendor** to apply to expenses that don't auto-match a vendor. If you leave it blank, those expenses export as **Credit Card Misc** or **Debit Card Misc**. Learn how vendors are imported, matched, and exported in [QuickBooks Online Vendor Matching](/articles/new-expensify/connections/accounting/quickbooks-online/Manage-Vendor-Matching-for-QuickBooks-Online).
  - Vendor bill
    - If exporting as vendor bills, select the AP account and optionally select a **Default vendor**. QuickBooks Online doesn't substitute a **Credit Card Misc** or **Debit Card Misc** vendor on vendor bill exports.
    - Vendor bill is unavailable when locations are imported as tags. To keep it available, import locations as report fields (only available on the **Control** plan)
- **Export Consolidated Travel Billing expenses as**: This option appears only when [Consolidated Travel Billing](/travel/hubs/consolidated-travel-billing/) is enabled. Travel expenses export as credit card charges. Click it to open the **Consolidated Travel Billing** page, then select the **Credit card account** where travel expenses will post in QuickBooks Online.
- **Sync Consolidated Travel Billing settlements**: This toggle is on the **Consolidated Travel Billing** page, below **Credit card account**. Turn it on to continuously reconcile settlements through QuickBooks Online. Turning it on opens a picker where you choose the **Reconciliation account** that matches your settlement account, and that account then appears in a **Reconciliation account** row below the toggle. The toggle stays locked until you select a **Credit card account** and enable **Auto-sync** on the **Advanced** page.

---

# Step 3: Configure Advanced Settings

To manage automation and other connection preferences:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**
2. Select **Configure** next to QuickBooks Online
3. Select **Advanced**
4. Configure the following:

- **Auto-sync**: Automatically updates data between QuickBooks Online and Expensify
- **Invite employees**: Imports and invites employees from QuickBooks Online
- **Auto-create entities**: Expensify automatically creates vendors in QuickBooks Online if they don’t exist already, and auto-creates customers when exporting invoices. Turning this setting on or off doesn’t change the **Default vendor** you selected under **Export**
- **Create QuickBooks Online vendors**: Enable this setting to allow workspace admins to create vendors in Expensify and sync them to QuickBooks Online. This setting is available when **Export company card expenses as** is set to **Credit card** or **Debit card**. To create a vendor:
  1. Select **Workspaces > [workspace name] > Vendors > Add vendor**.
  2. Enter a name in the **Name** field.
  3. Select **Save**.
- **Sync reimbursed reports**:
  - If marked as paid in QuickBooks Online, the report will show as reimbursed in Expensify
  - If reimbursed via ACH in Expensify, the status will sync to paid in QuickBooks
- **QuickBooks bill payment account**: Select where payments for expense reports are recorded
- **QuickBooks invoice collections account**: Select where payments for invoices are recorded
- **Sync Consolidated Travel Billing settlements**: This option appears only when [Consolidated Travel Billing](/travel/hubs/consolidated-travel-billing/) is enabled. Turn on this toggle to continuously reconcile settlements through QuickBooks Online. When enabled, select a **Reconciliation account** to match your settlement account. Auto-sync must be enabled to use this setting.
- **QuickBooks Online currency conversion fee account**: Select the account for currency conversion (FX) fees. This setting appears under **Sync reimbursed reports** only when it is enabled, you reimburse through Expensify, and a business bank account is connected. If **Workspaces > [workspace name] > Workflows > Payments > Currency conversion fees** is set to **Company pays**, each cross-border reimbursement exports a separate journal entry for the fee alongside the bill payment. This journal entry:
  - Debits the selected currency conversion fee account and credits cash
  - Uses the memo “Foreign Exchange Fees for Expensify report [reportID]”
  - Only exports if this account is mapped

---

# FAQ

# How do I know if a report is exported successfully?

A message confirming the export will be posted in the chat for the corresponding report.

# What if I manually export a report that was already exported?

Expensify will alert you before re-exporting. If you choose to proceed, a duplicate report will appear in QuickBooks Online.

# Will enabling Auto Sync affect existing reports?

No. Only newly approved reports will auto-export. Any old reports must be manually exported.

# What happens when reimbursed reports are synced?

- Reports reimbursed via ACH in Expensify will show as **Paid** in QuickBooks Online
- Reports marked **Paid** in QuickBooks Online will update to **Reimbursed** in Expensify during the next sync

# Why can't I export reports as vendor bills or checks?

This is likely due to the **Locations** import setting. Vendor bill and check exports are unavailable when locations are imported as tags. To unlock vendor bill and check exports:
- Turn off location imports, or
- Import locations as report fields, which are only available on the **Control** plan

## Why aren't my Items importing from QuickBooks Online?

Only Items with Purchasing Information configured in QuickBooks Online can be imported into Expensify. Imported Items are created as categories.
