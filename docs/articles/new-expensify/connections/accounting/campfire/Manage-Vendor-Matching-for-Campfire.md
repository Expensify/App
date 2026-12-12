---
title: Manage Vendor Matching for Campfire
description: Learn how Campfire vendor matching assigns vendors to non-reimbursable company card expenses, including automatic matching, manual selection, and which Campfire vendors are eligible.
keywords: [Campfire, vendor matching, vendor, company card expenses, credit cards, default vendor for all company cards, Credit Card Misc, no vendors found, vendor no longer valid]
internalScope: Audience is members viewing or editing expenses and workspace admins using the Campfire connection for company card expenses. Covers Vendor field visibility and edit access, imported Campfire vendors, automatic and manual vendor assignment, which Campfire vendor records are eligible, default vendor behavior, the Credit Card Misc export fallback, and vendors that are no longer valid. Does not cover Campfire connection setup, other Campfire configuration settings, or vendor matching for other accounting connections.
order: 4
---

# Manage Vendor Matching for Campfire

Vendor matching helps you get the right vendor on your non-reimbursable company card expenses before they export to Campfire. Expensify imports eligible vendors from Campfire and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use Campfire vendor matching

In workspaces connected to Campfire, all members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to Campfire yet, learn how to [connect to Campfire](/articles/new-expensify/connections/accounting/campfire/Connect-to-Campfire).

## How to select a Campfire vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

The vendor you select must still be active in Campfire.

![Expense showing the Vendor field with a vendor selected]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a default vendor for all company cards

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name] > Connections**.
2. Select **Configure** next to **Campfire**.
3. Select **Export**.
4. Select **Default vendor for all company cards**.
5. Select a vendor from your imported Campfire vendor list.

Setting a default is optional. When a company card expense exports to Campfire, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the workspace default, if one is configured. If no default is set, Expensify uses **Credit Card Misc**, as described below.

## How vendors are matched to company card expenses

Expensify assigns vendors automatically in the following order:

 - If a merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported Campfire vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## How Expensify chooses a vendor when exporting to Campfire

When Expensify exports a non-reimbursable company card expense to Campfire, it uses the first applicable option below:

 - If the expense has a vendor in the **Vendor** field, Expensify exports it to that vendor.
 - If the **Vendor** field is blank and your workspace has a **Default vendor for all company cards** set, Expensify exports the expense to that vendor.
 - If the **Vendor** field is blank and your workspace has no **Default vendor for all company cards** set, Expensify exports the expense to **Credit card misc**.

## Which Campfire vendors appear in your vendor list in Expensify

Expensify imports only the Campfire records that can be assigned to an expense. A Campfire record appears in your vendor list when it is both:

 - A vendor record, not a customer record.
 - Active in Campfire.

Deactivating a vendor in Campfire removes it from the list the next time the connection syncs, so it can no longer be matched or selected.

## Where to find your imported Campfire vendors in Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Vendors**.
3. Use **Find vendor** to search the list by name.
4. Select a vendor to view its read-only **Name** and **External ID**.

Vendors are managed in Campfire, and the list refreshes when the connection syncs. To stop a vendor from appearing in the **Vendor** field on expenses, disable it in the **Enabled** column.

## How vendors that are no longer valid affect expenses

If a vendor assigned to an expense is removed or deactivated in Campfire, the expense displays a **Vendor no longer valid** error, similar to category, tag, and tax violations.

Select an active vendor on the expense to clear the error.

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional. Expensify automatically attempts to match a vendor using your imported Campfire vendor list. If no match is found, the field can remain blank, and the expense exports using the **Default vendor for all company cards** configured in your Campfire export settings, or **Credit Card Misc** if no default is set.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## Why don't I see any vendors to choose from?

The vendor selector shows **No vendors found** when your Campfire vendor list is empty. Add the vendors in Campfire, then sync the connection again.

## Why is a Campfire vendor missing from the list?

The vendor is either inactive in Campfire or is a customer record rather than a vendor record. Only active Campfire vendor records are imported. Reactivate the vendor in Campfire, then sync the connection again.

## How do I know why Expensify assigned a vendor automatically?

When Expensify automatically assigns a vendor, Concierge posts a system message on the expense indicating whether the vendor was assigned by a merchant rule or by vendor matching.
