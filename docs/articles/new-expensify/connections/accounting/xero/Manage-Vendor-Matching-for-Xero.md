---
title: Manage Vendor Matching for Xero
description: Learn how Xero vendor matching assigns contacts to non-reimbursable company card expenses before they export as bank transactions, including automatic matching and manual selection.
keywords: [Xero, vendor matching, vendor, contacts, suppliers, company card expenses, bank transactions]
internalScope: Audience is members viewing or editing expenses and workspace admins using the Xero connection. Covers Vendor field visibility and edit access, imported Xero contacts, automatic and manual vendor assignment, default vendor behavior, and how vendors are assigned when company card expenses export as bank transactions. Does not cover Xero connection setup or other export types.
---

# Manage Vendor Matching for Xero

Vendor matching helps you get the right vendor on your non-reimbursable expenses before they export to Xero as bank transactions. Expensify imports eligible contacts from Xero and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or select a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use Xero vendor matching

In workspaces connected to Xero, workspace admins can set the **Default vendor**.

All members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to Xero yet, [learn how to connect to Xero](/articles/new-expensify/connections/accounting/xero/Connect-to-Xero).

## How to select a Xero vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a fallback (default) vendor for non-reimbursable expenses

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Connections**, then select **Configure** next to Xero.
3. Select **Export**.
4. Select **Default vendor**.
5. Choose a vendor from the list.

Setting a default is optional. When an expense exports to Xero as a bank transaction, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the workspace default, if one is configured. If no default vendor is configured, expenses export to the vendor **Credit Card Misc**.

## How vendors are matched to non-reimbursable expenses
Expensify assigns vendors automatically in the following order:
1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.

 - If a workspace merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your Xero vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## How Xero contacts are available for vendor matching

Expensify imports and stores Contacts from Xero for vendor matching.

Contacts marked as Customers are excluded _unless_ they are also marked as Suppliers. This means the **Vendor** list includes contacts that are marked as both Customers and Suppliers.

Contacts marked as Customers but not Suppliers aren't available for vendor matching.

## How Expensify chooses a vendor when exporting to Xero

When Expensify exports a non-reimbursable company card expense to Xero, it uses the first applicable option below:

 - If the expense has a vendor in the **Vendor** field, Expensify exports it to that vendor.
 - If the **Vendor** field is blank and your workspace has a **Default vendor for all company cards** set, Expensify exports the expense to that vendor.
 - If the **Vendor** field is blank and your workspace has no **Default vendor for all company cards** set, Expensify exports the expense to **Credit card misc**.

---

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional.

Expensify automatically attempts to match a vendor using eligible contacts imported from Xero. If no match is found, the field can remain blank. At export, Expensify uses the **Default vendor** if one is configured, or **Credit Card Misc** if no default is set.

## Which Xero contacts appear in the Vendor field?

Expensify imports Xero contacts and excludes contacts that are marked as Customers unless they're also marked as Suppliers.

A contact marked only as a Customer won't appear in the **Vendor** field. A contact marked as both a Customer and a Supplier can appear.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.
