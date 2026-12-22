---
title: Manage Vendor Matching for QuickBooks Online
description: Learn how QuickBooks Online vendor matching assigns vendors to non-reimbursable company card expenses before they export, including automatic matching, manual selection, and default vendor behavior.
keywords: [QuickBooks Online, vendor matching, vendor, company card expenses, default vendor, Credit Card Misc, Debit Card Misc, credit card export]
internalScope: Audience is members viewing or editing expenses and workspace admins using the QuickBooks Online connection with Credit card or Debit card company card exports. Covers Vendor field visibility and edit access, imported vendors, automatic and manual vendor assignment, default vendor behavior, and vendor export order. Does not cover QuickBooks Online connection setup or other export types.
---

# Manage Vendor Matching for QuickBooks Online

Vendor matching helps you get the right vendor on your non-reimbursable company card expenses before they export to QuickBooks Online. Expensify imports eligible vendors from QuickBooks Online and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use QuickBooks Online vendor matching

This feature is available in workspaces that:

 - Are connected to QuickBooks Online.
 - Have **Credit card** or **Debit card** selected under **Export company card expenses as** in the QuickBooks Online configuration.

In these workspaces, workspace admins can set the **Default vendor**.

All members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to QuickBooks Online yet, learn how to [connect to QuickBooks Online](/articles/new-expensify/connections/accounting/quickbooks-online/Connect-to-QuickBooks-Online).

## How to select a QuickBooks Online vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

If **Create QuickBooks Online vendors** is enabled under **Advanced** in your QuickBooks Online configuration, workspace admins can also create a vendor directly from the expense's **Vendor** field:

1. Select the **Add vendor** icon (+).
2. Enter a name in the **Name** field.
3. Select **Save** to create the vendor in QuickBooks Online and assign it to the expense.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a fallback (default) vendor for QuickBooks Online company card expenses

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**, then select **Configure** next to QuickBooks Online.
2. Select **Export**.
3. Under **Export company card expenses as**, select **Credit card** or **Debit card**.
4. Select a **Default vendor**.

Setting a default is optional. When a company card expense exports to QuickBooks Online, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the workspace default, if one is configured. If no default vendor is configured, expenses export to **Credit Card Misc** or **Debit Card Misc**.

![QuickBooks Online Export settings showing the Export company card expenses as setting and the Default vendor dropdown]({{site.url}}/assets/images/qbo-default-vendor.png){:width="100%"}

## How vendors are matched to company card expenses

Expensify assigns vendors automatically in the following order:

 - If a workspace merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported QuickBooks Online vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## How vendors export to QuickBooks Online

When company card expenses are exported, Expensify assigns vendors in the following order:

1. The vendor selected on the expense.
2. The **Default vendor** configured in workspace settings.
3. **Credit Card Misc** or **Debit Card Misc**, if neither of the above is available.

## How inactive QuickBooks Online vendors affect expenses

If a vendor assigned to an expense becomes inactive in QuickBooks Online, or if the QuickBooks Online connection is removed, the expense displays a violation, similar to category, tag, and tax violations.

Update the expense with an active vendor to clear the violation.

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional.

Expensify automatically attempts to match a vendor using your imported QuickBooks Online vendor list. If no match is found, the field can remain blank. When the expense exports, Expensify uses the configured **Default vendor**. If no default vendor is configured, the expense exports to Credit Card Misc or Debit Card Misc.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.
