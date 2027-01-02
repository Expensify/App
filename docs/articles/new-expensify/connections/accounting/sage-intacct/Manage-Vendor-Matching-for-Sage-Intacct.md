---
title: Manage Vendor Matching for Sage Intacct
description: Learn how Sage Intacct vendor matching assigns vendors to non-reimbursable company card expenses before they export, including automatic matching, manual selection, and default vendor behavior.
keywords: [Sage Intacct, vendor matching, vendor, company card expenses, default vendor, Credit Card Charges, credit card export]
internalScope: Audience is members viewing or editing expenses and workspace admins using the Sage Intacct connection with Credit Card Charges company card exports. Covers Vendor field visibility and edit access, imported vendors, automatic and manual vendor assignment, default vendor behavior, and vendor export order. Does not cover Sage Intacct connection setup or other export types.
---

# Manage Vendor Matching for Sage Intacct

Vendor matching helps you get the right vendor on your non-reimbursable company card expenses before they export to Sage Intacct. Expensify imports eligible vendors from Sage Intacct and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use Sage Intacct vendor matching

This feature is available in workspaces that:

 - Are connected to Sage Intacct.
 - Have **Credit Card Charges** selected under **Export company card expenses as** in the Sage Intacct configuration.

In these workspaces, workspace admins can set the **Default vendor**.

All members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to Sage Intacct yet, learn how to [connect to Sage Intacct](/articles/new-expensify/connections/accounting/sage-intacct/Connect-to-Sage-Intacct).

## How to select a Sage Intacct vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

To let workspace admins create vendors, enable automatic vendor numbering in Sage Intacct, then select **Workspaces > [workspace name] > Connections**, select **Configure** next to Sage Intacct, and enable **Create Sage Intacct vendors** under **Advanced**. Admins can then select **Workspaces > [workspace name] > Vendors > Add vendor**, enter a name in the **Name** field, and select **Save** to create the vendor in Sage Intacct. Alternatively, on an editable non-reimbursable expense, admins can select **Vendor**, search for a new name with no results, and select **Create “[vendor name]” vendor** to create and assign it.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a fallback (default) vendor for Sage Intacct company card expenses

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**, then select **Configure** next to Sage Intacct.
2. Select **Export**.
3. Under **Export company card expenses as**, select **Credit Card Charges**.
4. Select a **Default vendor**.

Setting a default is optional. When a company card expense exports to Sage Intacct, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the workspace default, if one is configured. If no default vendor is configured, expenses export to the vendor Credit Card Misc.

![Sage Intacct Export settings with "Export company card expenses as" set to Credit Card Charges and the Default vendor dropdown visible]({{site.url}}/assets/images/2_Awesome_Co_Control_Intacct_-_Accounting.png){:width="100%"}

## How vendors are matched to company card expenses

Expensify assigns vendors automatically in the following order:

 - If a workspace merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported Sage Intacct vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## How vendors export to Sage Intacct

When company card expenses are exported, Expensify assigns vendors in the following order:

1. The vendor selected on the expense.
2. The **Default vendor** configured in workspace settings.
3. Credit Card Misc, if neither of the above is available.


# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional.

Expensify automatically attempts to match a vendor using your imported Sage Intacct vendor list. If no match is found, the field can remain blank. When the expense exports, Expensify uses the configured **Default vendor**. If no default vendor is configured, the expense exports to Credit Card Misc.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## How do I know why Expensify assigned a vendor automatically?

When Expensify automatically assigns a vendor, Concierge posts a system message on the expense indicating whether the vendor was assigned by a merchant rule or by vendor matching.
