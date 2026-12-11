---
title: Manage Vendor Matching for Rillet
description: Learn how Rillet vendor matching assigns vendors to non-reimbursable company card expenses before they export, including automatic matching, manual selection, and default vendor behavior.
keywords: [Rillet, vendor matching, vendor, company card expenses, default company card vendor, credit cards, company card export]
internalScope: Audience is members viewing or editing expenses and workspace admins using the Rillet connection for company card exports. Covers Vendor field visibility and edit access, imported Rillet vendors, automatic and manual vendor assignment, default company card vendor behavior, and vendors that are no longer valid. Does not cover Rillet connection setup, other Rillet configuration settings, or vendor matching for other accounting connections.
---

# Manage Vendor Matching for Rillet

Vendor matching helps you get the right vendor on your non-reimbursable company card expenses before they export to Rillet. Expensify imports eligible vendors from Rillet and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use Rillet vendor matching

In workspaces connected to Rillet, all members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to Rillet yet, learn how to [connect to Rillet](/articles/new-expensify/connections/accounting/rillet/Connect-to-Rillet).

## How to select a Rillet vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

The vendor you select must still be active in Rillet.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a default vendor for all company cards

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Configure** next to Rillet.
3. Select **Export**.
4. Select **Default company card vendor**.
5. Select a vendor from your imported Rillet vendor list.

Setting a default is optional. When a company card expense exports to Rillet, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the **Default company card vendor**, if one is configured.

## How vendors are matched to Rillet company card expenses

Expensify assigns vendors automatically in the following order:

 - If a merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported Rillet vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## How Expensify chooses a vendor when exporting to Rillet

When Expensify exports a non-reimbursable expense to Rillet, it uses the first applicable option below:

 - If the expense has a vendor in the **Vendor** field, Expensify exports it to that vendor.
 - If the **Vendor** field is blank and your workspace has a **Default vendor for all company cards** set, Expensify exports the expense to that vendor.
 - If the **Vendor** field is blank and your workspace has no **Default vendor for all company cards** set, Expensify exports the expense to **Credit card misc**.

## Where to find your imported Rillet vendors in Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Vendors**.
2. Use **Find vendor** to search the list by name.
3. Select a vendor to view its read-only **Name** and **External ID**.

Vendors are managed in Rillet, and the list refreshes when the connection syncs. To stop a vendor from appearing in the **Vendor** field on expenses, disable it in the **Enabled** column.

## How vendors that are no longer valid affect expenses

If a vendor assigned to an expense is removed or deactivated in Rillet, the expense displays a **Vendor no longer valid** error, similar to category, tag, and tax violations.

Select an active vendor on the expense to clear the error.

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional. Expensify automatically attempts to match a vendor using your imported Rillet vendor list. If no match is found, the field can remain blank, and the expense exports using the **Default vendor for all company cards** configured in your Campfire export settings, or **Credit Card Misc** if no default is set.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## Why don't I see any vendors to choose from?

The vendor selector shows **No vendors found** when your Rillet vendor list is empty. Add the vendors in Rillet, then sync the connection again.

## How do I know why Expensify assigned a vendor automatically?

When Expensify automatically assigns a vendor, Concierge posts a system message on the expense indicating whether the vendor was assigned by a merchant rule or by vendor matching.
