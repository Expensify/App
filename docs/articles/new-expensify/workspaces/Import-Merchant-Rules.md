---
title: Import Merchant Rules using a spreadsheet
description: Learn how to bulk-create Merchant Rules by importing a spreadsheet, and how Tag values are interpreted for single-level and multi-level tags.
keywords: [New Expensify, import merchant rules, merchant rules spreadsheet, bulk merchant rules, import rules CSV, workspace rules, multi-level tags import]
internalScope: Audience is workspace admins on the Control plan with Rules enabled. Covers bulk-creating merchant rules by importing a spreadsheet and how tag cells are interpreted for single-level and multi-level tags. Does not cover creating merchant rules manually, personal expense rules, importing tags themselves, or importing bank rules exported from QuickBooks Online.
---

# Import Merchant Rules using a spreadsheet

Importing a spreadsheet lets Workspace Admins create many Merchant Rules at once instead of adding them one at a time. Map each column in your file to a merchant rule field, and Expensify creates a rule for every row so matching expenses are automatically coded.

If your workspace is connected to QuickBooks Online, you can import the bank rules file QuickBooks Online exports without mapping any columns. Learn how to [import QuickBooks Online rules as merchant rules](/articles/new-expensify/connections/accounting/quickbooks-online/Import-QuickBooks-Online-Rules-as-Merchant-Rules).

---

## Who can import Merchant Rules

To import Merchant Rules, you must be:

- A Workspace Admin.
- On a workspace with **Rules** enabled (available on the Control plan).

If **Rules** is not enabled, [learn how to enable Rules on a workspace](/articles/new-expensify/workspaces/Workspace-Rules#how-to-enable-rules-on-a-workspace).

---

## How to import Merchant Rules using a spreadsheet

Prepare a spreadsheet where each row is one rule. Include a column for the merchant to match and a column for each field you want the rule to update (for example, Tag).

1. In the navigation tabs (on the left on web, on the bottom on mobile), click **Workspaces > [workspace name]**.
2. Select **Rules**.
3. Select **More**, then choose **Import merchant rules**.
4. Drag and drop your spreadsheet into the window, or select **Choose file** to upload your spreadsheet.
5. Map each column to a merchant rule field. Map the merchant column to **Merchant is** or **Merchant contains**, and map at least one field to update, such as **Updated merchant**, **Updated category**, **Updated tag**, or **Updated description**.
6. Select **Import**.

You must map at least one **Merchant is** or **Merchant contains** column plus at least one field to update, or the import can't complete.

![Merchant rules import page showing mapping]({{site.url}}/assets/images/Rules_import-merchant-rules-mapping.png){:width="100%"}

---

## How Tag values are interpreted when importing Merchant Rules

How a colon in a Tag cell is read depends on how your workspace tags are set up **at the time of import**, so set up your tags before importing. Learn more about [expense tags](/articles/new-expensify/workspaces/Create-and-manage-expense-tags).

- **Workspace with multi-level tags:** A colon separates tag levels. A Tag cell of `Parent: Child` is imported as a multi-level tag with the first level set to `Parent` and the second level set to `Child`. Any spaces around the colon are trimmed.
- **Workspace with a single-level tag list:** A colon is part of the tag name. A Tag cell of `ab:cd` is imported as one tag named `ab:cd`.

---

## What happens after you import Merchant Rules

- A confirmation message shows how many Merchant Rules were added.
- Each new rule appears on the **Expense defaults** tab of the **Rules** page and is applied to matching expenses going forward.

---

# FAQ

## Why did some rows not import as Merchant Rules?

A row is skipped when it duplicates an existing rule, or when the required columns aren't mapped. Make sure you mapped a **Merchant is** or **Merchant contains** column plus at least one field to update.

## Why did my imported Tag value display differently than expected?

Tag cells are interpreted based on your workspace tag setup at the time of import. On a workspace with multi-level tags, a colon splits the value into tag levels; on a workspace with a single-level tag list, the colon stays part of the tag name. Set up your tags before importing so the values are read the way you intend.

## Can I import Merchant Rules on mobile?

Yes. You can import Merchant Rules on both web and mobile from the **Rules** page. On a smaller screen you choose the file rather than drag and drop it.
