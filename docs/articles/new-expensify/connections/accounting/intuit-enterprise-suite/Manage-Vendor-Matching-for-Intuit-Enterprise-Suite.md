---
title: Manage Vendor Matching for Intuit Enterprise Suite
description: Learn how Intuit Enterprise Suite vendor matching assigns vendors to non-reimbursable company card expenses before they export, including automatic matching, manual selection, and default vendor behavior.
keywords: [Intuit Enterprise Suite, IES, vendor matching, vendor, company card expenses, default company card vendor, credit cards, company card export]
internalScope: Audience is members viewing or editing expenses and workspace admins using the Intuit Enterprise Suite connection for company card exports. Covers Vendor field visibility and edit access, imported Intuit Enterprise Suite vendors, automatic and manual vendor assignment, default company card vendor behavior, and vendors that are no longer valid. Does not cover Intuit Enterprise Suite connection setup, other Intuit Enterprise Suite configuration settings, or vendor matching for other accounting connections.
---

# Manage Vendor Matching for Intuit Enterprise Suite

Vendor matching helps you get the right vendor on your non-reimbursable company card expenses before they export to Intuit Enterprise Suite. Expensify imports eligible vendors from Intuit Enterprise Suite and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use Intuit Enterprise Suite vendor matching

This feature is available in workspaces that:

 - Are connected to Intuit Enterprise Suite.
 - Have **Export company card expenses as** set to **Credit card** or **Debit card** in the Intuit Enterprise Suite configuration in Expensify.

In these workspaces, workspace admins can configure the default company card vendor using **Default vendor** in the export settings.

All members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to Intuit Enterprise Suite yet, learn how to [connect to Intuit Enterprise Suite](/articles/new-expensify/connections/accounting/intuit-enterprise-suite/Connect-to-Intuit-Enterprise-Suite).

## How to select an Intuit Enterprise Suite vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

The vendor you select must still be active in Intuit Enterprise Suite.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a default company card vendor for Intuit Enterprise Suite

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Connections**, then select **Configure** next to Intuit Enterprise Suite.
3. Select **Export**.
4. Select **Export company card expenses as**.
5. Select **Default vendor**.
6. Select a vendor from your imported Intuit Enterprise Suite vendor list.

Setting a default is optional. When a company card expense exports to Intuit Enterprise Suite, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the default company card vendor, if one is configured. If no default is set, expenses export to **Credit Card Misc.** or **Debit Card Misc.**

## How vendors are matched to Intuit Enterprise Suite company card expenses

Expensify assigns vendors automatically in the following order:

 - If a workspace merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported Intuit Enterprise Suite vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## Where to find your imported Intuit Enterprise Suite vendors

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Vendors**.
3. Use **Find vendor** to search the list by name.
4. Select a vendor to view its read-only **Name** and **External ID**.

Vendors are managed in Intuit Enterprise Suite, and the list refreshes when the connection syncs. To stop a vendor from appearing in the **Vendor** field on expenses, disable it in the **Enabled** column.

## How vendors export to Intuit Enterprise Suite

When company card expenses are exported, Expensify assigns vendors in the following order:

1. The vendor selected on the expense.
2. The **Default company card vendor** configured in the Intuit Enterprise Suite export settings.
3. **Credit Card Misc.** or **Debit Card Misc.**, if neither of the above is available.

## How vendors that are no longer valid affect expenses

If a vendor assigned to an expense is removed or deactivated in Intuit Enterprise Suite, the expense displays a **Vendor no longer valid** error, similar to category, tag, and tax violations.

Select an active vendor on the expense to clear the error.

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional.

Expensify automatically attempts to match a vendor using your imported Intuit Enterprise Suite vendor list. If no match is found, the field can remain blank, and the expense exports using the **Default company card vendor** configured in your Intuit Enterprise Suite export settings, or **Credit Card Misc.** or **Debit Card Misc.** if no default is set.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## Why don't I see any vendors to choose from?

If your Intuit Enterprise Suite vendor list is empty, you won't see any vendors to choose from. Add vendors in Intuit Enterprise Suite, then sync the connection again.

## How do I know why Expensify assigned a vendor automatically?

When Expensify automatically assigns a vendor, Concierge posts a system message on the expense indicating whether the vendor was assigned by a merchant rule or by vendor matching.
