---
title: Manage Vendor Matching for Zoho Books
description: Learn how Zoho Books vendor matching assigns vendors on non-reimbursable expenses and how to configure the default company card vendor for Zoho Books exports.
keywords: [Zoho Books, vendor matching, expense vendor, non-reimbursable expenses, default vendor for all company cards, employee vendor]
internalScope: Audience is members and admins of workspaces connected to Zoho Books. Covers vendor selection on expenses, automatic matching, and the default company card vendor used at export.
order: 4
---

# Manage Vendor Matching for Zoho Books

Vendor matching helps you get the right vendor on your non-reimbursable expenses before they export to Zoho Books. Expensify imports eligible vendors from Zoho Books and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can manage Zoho Books vendors

In workspaces connected to Zoho Books, workspace admins can set the **Default vendor for all company cards**.

All members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your organization isn't connected yet, learn how to [connect to Zoho Books](/articles/new-expensify/connections/zoho-books/Connect-to-Zoho-Books).

## How to select a Zoho Books vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

The vendor you select must still be active in Zoho Books.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a default company card vendor for Zoho Books

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Configure** next to Zoho Books.
3. Select **Export**.
4. Select **Default vendor for all company cards**.
5. Select a vendor from your imported Zoho Books vendor list.

Setting a default is optional. When a company card expense exports to Zoho Books, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the workspace default, if one is configured.

## How vendors are matched to expenses

Expensify assigns vendors automatically in the following order:

- If a workspace rule specifies a vendor, Expensify assigns that vendor.
- Otherwise, Expensify searches the workspace **Vendor** list for a match to the merchant name. For example, **STARBUCKS #456 DOWNTOWN** can match **Starbucks**.
- If neither method assigns a vendor, the **Vendor** field stays blank unless a member selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.
 
Members can manually select a vendor from the searchable **Vendor** field on an expense at any time. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. You can leave the **Vendor** field blank. If it’s still blank when a company card expense exports, Expensify uses the workspace default if one is configured. Expenses can also export to Zoho Books without a vendor.

## What if a vendor is missing from the list? 

Vendors come from your connected Zoho Books organization. If a vendor is missing, add or update it in Zoho Books, then sync the connection again. 

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense? 

No. The **Vendor** field only shows on non-reimbursable expenses. 

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.
