---
title: Manage Vendor Matching for Campfire
description: Learn how Campfire vendor matching assigns vendors to non-reimbursable company card expenses, including automatic matching, manual selection, and which Campfire vendors are eligible.
keywords: [Campfire, vendor matching, vendor, company card expenses, credit cards, default vendor for all company cards, Credit Card Misc, no vendors found, vendor no longer valid]
internalScope: Audience is workspace admins using the Campfire connection for company card expenses. Covers imported Campfire vendors, automatic and manual vendor assignment, which Campfire vendor records are eligible, default vendor behavior, the Credit Card Misc export fallback, and vendors that are no longer valid. Does not cover Campfire connection setup, other Campfire configuration settings, or vendor matching for other accounting connections.
order: 4
---

# Manage Vendor Matching for Campfire

Campfire vendor matching lets workspace admins review and update the vendor assigned to non-reimbursable company card expenses. Expensify imports your Campfire vendor list, automatically matches vendors where possible, and lets admins set or update the **Vendor** field. This helps ensure expenses carry the correct vendor instead of requiring manual corrections in Campfire.

## Who can use Campfire vendor matching

This feature is available to workspace admins whose workspace:

 - Is connected to Campfire.
 - Has finished configuring the Campfire connection.

## Which Campfire vendors are eligible for matching

Expensify imports only the Campfire records that can be assigned to an expense. A Campfire record appears in your vendor list when it is both:

 - A vendor record, not a customer record.
 - Active in Campfire.

Deactivating a vendor in Campfire removes it from the list the next time the connection syncs, so it can no longer be matched or selected.

## How vendors are matched to Campfire company card expenses

Expensify assigns vendors automatically in the following order:

 - If a merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported Campfire vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty until a workspace admin selects one.

The **Vendor** field appears only on non-reimbursable expenses. It isn't shown on reimbursable expenses or on invoices.

## How to select a Campfire vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign.
5. Select **Save**.

Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## Where to find your imported Campfire vendors

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Vendors**.
3. Use **Find vendor** to search the list by name.
4. Select a vendor to view its read-only **Name** and **External ID**.

Vendors are managed in Campfire, and the list refreshes when the connection syncs. To stop a vendor from appearing in the **Vendor** field on expenses, disable it in the **Enabled** column.

## How to set a default vendor for all company cards in Campfire

1. In the navigation tabs (on the left on web, on the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **Connections**, then select **Configure** next to Campfire.
3. Select **Export**.
4. Select **Default vendor for all company cards**.
5. Select a vendor from your imported Campfire vendor list.

The default vendor is used only when an expense doesn't already have a vendor assigned.

## How vendors export to Campfire

When company card expenses are exported, Expensify assigns vendors in the following order:

1. The vendor selected on the expense.
2. The **Default vendor for all company cards** configured in the Campfire export settings.
3. A vendor named **Credit Card Misc**, if neither of the above is available.

If no active **Credit Card Misc** vendor exists in Campfire, Expensify reactivates an inactive one or creates a new one on the first export that needs it, and reuses it afterward. Expensify does not set it as your **Default vendor for all company cards**, so that setting stays empty until you choose a vendor yourself.

## How vendors that are no longer valid affect expenses

If a vendor assigned to an expense is removed or deactivated in Campfire, the expense displays a **Vendor no longer valid** error, similar to category, tag, and tax violations.

Select an active vendor on the expense to clear the error.

# FAQ

## Do I have to set a vendor?

No. The **Vendor** field is optional. Expensify automatically attempts to match a vendor using your imported Campfire vendor list. If no match is found, the field can remain blank, and the expense exports using the **Default vendor for all company cards** configured in your Campfire export settings, or **Credit Card Misc** if no default is set.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a workspace admin manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## Why don't I see any vendors to choose from?

The vendor selector shows **No vendors found** when your Campfire vendor list is empty. Add the vendors in Campfire, then sync the connection again.

## Why is a Campfire vendor missing from the list?

The vendor is either inactive in Campfire or is a customer record rather than a vendor record. Only active Campfire vendor records are imported. Reactivate the vendor in Campfire, then sync the connection again.
