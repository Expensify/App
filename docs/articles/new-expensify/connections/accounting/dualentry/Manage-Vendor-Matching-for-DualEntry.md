---
title: Manage Vendor Matching for DualEntry
description: Learn how DualEntry vendor matching assigns vendors to non-reimbursable company card expenses before they export, including automatic matching, manual selection, company scoping, and default vendor behavior.
keywords: [DualEntry, vendor matching, vendor, company card expenses, default vendor for all company cards, Credit Card Misc, company card export]
internalScope: Audience is members viewing or editing expenses and workspace admins using the DualEntry connection for company card exports. Covers Vendor field visibility and edit access, imported DualEntry vendors, company scoping, automatic and manual vendor assignment, default vendor behavior, the Credit Card Misc export fallback, and vendors that are no longer valid. Does not cover DualEntry connection setup, other DualEntry configuration settings, or vendor matching for other accounting connections.
order: 3
---

# Manage Vendor Matching for DualEntry

Vendor matching helps you get the right vendor on your non-reimbursable company card expenses before they export to DualEntry. Expensify imports eligible vendors from DualEntry and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use DualEntry vendor matching

In workspaces with a connected and fully configured DualEntry connection, workspace admins can set the **Default vendor for all company cards**.

All members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

If your workspace isn't connected to DualEntry yet, learn how to [connect to DualEntry](/articles/new-expensify/connections/accounting/dualentry/Connect-to-DualEntry).

## How to select a DualEntry vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

The vendor you select must still be active in DualEntry and available to the **Company** selected for the connection.

![The expense details view for a non-reimbursable company card expense on a DualEntry-connected workspace, with the Vendor row visible directly below Category and a matched vendor name shown]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a default company card vendor for DualEntry

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Connections**, then select **Configure** next to DualEntry.
3. Select **Export**.
4. Select **Default vendor for all company cards**.
5. Select a vendor from your imported DualEntry vendor list.

Setting a default is optional. When a company card expense exports to DualEntry, Expensify uses the vendor already assigned to the expense. If the **Vendor** field is blank at export, Expensify uses the workspace default, if one is configured. If no default is set, Expensify uses **Credit Card Misc**, as described below.

## How vendors are matched to DualEntry company card expenses

Expensify assigns vendors automatically in the following order:

 - If a workspace merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported DualEntry vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## Which DualEntry vendors are available in Expensify

Expensify only imports the vendors a workspace can actually export to. A DualEntry vendor appears in Expensify when it is:

 - Active in DualEntry.
 - Either assigned to the **Company** selected for the connection, or not assigned to any company.

Vendors assigned to a different company are not available, so changing the **Company** on the connection changes which vendors you can select.

The same list is used everywhere vendors appear in Expensify: automatic matching, the **Vendor** field on an expense, workspace merchant rules, and the **Default vendor for all company cards** setting.

## Where to find your imported DualEntry vendors

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Vendors**.
3. Use **Find vendor** to search the list by name.
4. Select a vendor to view its read-only **Name** and **External ID**.

Vendors are managed in DualEntry, and the list refreshes when the connection syncs. To stop a vendor from appearing in the **Vendor** field on expenses, disable it in the **Enabled** column.

## How vendors export to DualEntry

When company card expenses are exported, Expensify assigns vendors in the following order:

1. The vendor selected on the expense.
2. The **Default vendor for all company cards** configured in the DualEntry export settings.
3. A vendor named **Credit Card Misc**, if neither of the above is available.

If no **Credit Card Misc** vendor exists in DualEntry, Expensify creates one on the first export that needs it and reuses it afterward. Expensify does not set it as your **Default vendor for all company cards**, so that setting stays empty until you choose a vendor yourself.

## What happens when a DualEntry vendor is no longer valid

If a vendor assigned to an expense is deactivated in DualEntry, or is no longer available to the selected **Company**, the expense displays a **Vendor no longer valid** error, similar to category, tag, and tax violations.

Select an active vendor on the expense to clear the error. You can also select **None** to leave the **Vendor** field empty.

A merchant rule that points at a vendor which is no longer available displays **Vendor unavailable** instead of a vendor name. Edit the rule and choose an available vendor to resolve it.

---

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. The **Vendor** field is optional.

Expensify automatically attempts to match a vendor using your imported DualEntry vendor list. If no match is found, the field can remain blank, and the expense exports using the **Default vendor for all company cards** configured in your DualEntry export settings, or **Credit Card Misc** if no default is set.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## Why don't I see any vendors to choose from?

The vendor selector shows **No vendors found** when no DualEntry vendors are available to your workspace. This happens when your DualEntry vendor list is empty, when every vendor is inactive, or when every vendor belongs to a different company than the one selected for the connection. Add or activate the vendors in DualEntry, then sync the connection again.

## Why did a vendor disappear after I changed the company?

Vendors are scoped to the **Company** selected for the DualEntry connection. After you change the company, vendors that belong only to the previous company are no longer available, and expenses or merchant rules using them need an available vendor selected instead.

## How do I know why Expensify assigned a vendor automatically?

When Expensify automatically assigns a vendor, Concierge posts a system message on the expense indicating whether the vendor was assigned by a merchant rule or by vendor matching.
