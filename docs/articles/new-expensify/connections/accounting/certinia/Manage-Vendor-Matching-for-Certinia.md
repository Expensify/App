---
title: Manage Vendor Matching for Certinia
description: Learn how Certinia FFA vendor matching assigns vendors to non-reimbursable expenses before they export as Payable Invoices, including automatic matching, manual selection, and default vendor behavior.
keywords: [Certinia, FinancialForce, FFA, vendor matching, vendor, company card expenses, Payable Invoices, default vendor]
internalScope: Audience is members viewing or editing expenses and workspace admins using the Certinia FFA connection. Covers Vendor field visibility and edit access, imported Certinia vendors, automatic and manual vendor assignment, default vendor behavior, how vendors affect Payable Invoice export, and vendors that are no longer valid. Does not cover Certinia connection setup, other Certinia configuration settings, Certinia PSA/SRP, or vendor matching for other accounting connections.
noindex: true
sitemap: false
---

# Manage Vendor Matching for Certinia

Vendor matching helps you get the right vendor on your non-reimbursable expenses before they export to Certinia FFA as Payable Invoices. Expensify imports eligible Certinia vendor accounts and matches them to your expenses when it can. You can review or change a match in the **Vendor** field, or pick a vendor if the field is blank.

Workspace admins can set a default vendor to use when an expense exports with the **Vendor** field blank.

## Who can use Certinia vendor matching

In workspaces connected to Certinia FFA, all members can see the **Vendor** field on expenses they have permission to view. If they can edit an expense, they can select or change its vendor.

The **Vendor** field is only available on non-reimbursable expenses. It isn't shown on reimbursable expenses or invoices.

Certinia vendor matching isn't available for Certinia PSA or SRP connections.

If your workspace isn't connected to Certinia yet, learn how to [connect to Certinia](/articles/new-expensify/connections/accounting/certinia/Connect-To-Certinia).

## How to select a Certinia vendor on an expense

1. Open the non-reimbursable expense.
2. Select **Vendor**.
3. Search for the vendor by name.
4. Select the vendor you want to assign, or select **None** to clear the current selection.
5. Select **Save**.

The vendor you select must still be available in your imported Certinia vendor list. 

![The expense details view for a non-reimbursable company card expense on a Certinia-connected workspace, with the Vendor row visible directly below Category and a matched vendor name shown]({{site.url}}/assets/images/Expense_select-vendor.png){:width="100%"}

## How to set a default vendor

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Configure** next to Certinia.
3. Select **Export**.
4. Select **Default vendor**.
5. Select a vendor from your imported Certinia vendor list.

Setting a **Default vendor** is optional. Expensify uses it at export when it can’t use the vendor on the expense and the company card has no vendor account set. See [how Expensify chooses a vendor when exporting to Certinia](#how-expensify-chooses-a-vendor-when-exporting-to-certinia).

## How vendors are matched to expenses

Expensify assigns vendors automatically in the following order:

 - If a merchant rule specifies a vendor, that vendor is assigned.
 - Otherwise, Expensify automatically matches the merchant name against your imported Certinia vendor list. For example, **STARBUCKS #456 DOWNTOWN** matches **Starbucks**.
 - If no match is found, the **Vendor** field remains empty unless a member with permission to edit the expense selects one.

Whenever a vendor is assigned automatically, Concierge posts a system message on the expense indicating whether the vendor was set by a merchant rule or by vendor matching.

Members with permission to edit an expense can manually select a vendor from its searchable **Vendor** field. Once a vendor is selected manually, Expensify preserves that selection and won't overwrite it with automatic matching.

## How Expensify chooses a vendor when exporting to Certinia

When a non-reimbursable expense exports to Certinia FFA, Expensify uses the first available account in this order:

1. The vendor in the expense’s **Vendor** field, if it’s still in your imported Certinia vendor list.
2. The vendor account set for the company card.
3. The **Default vendor** configured in your Certinia export settings.
4. The Certinia account linked to the report submitter’s email.

An expense can export even if the report submitter has no contact in Certinia, as long as Expensify can use one of the first three accounts.

Expensify creates one Payable Invoice per company card and vendor account combination on the report. For example, if expenses on the same card export to two different vendor accounts, Expensify creates two Payable Invoices.

Reimbursable expenses continue to export as one Payable Invoice made out to the employee.

## Which Certinia vendors appear in your vendor list in Expensify

Expensify imports Salesforce accounts from your connected Certinia FFA account. An account appears in your vendor list if its type is **Vendor** or **Supplier**.

## Where to find your imported Certinia vendors in Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Vendors**.
3. Use **Find vendor** to search the list by name.

Vendors are managed in Certinia, so the list is read-only in Expensify and refreshes when the connection syncs. To stop a vendor from appearing in the **Vendor** field on expenses, disable it in the **Enabled** column.

## How vendors that are no longer valid affect expenses

If a vendor assigned to an expense is removed or archived in Certinia, the expense displays a **Vendor no longer valid** error after the connection syncs, similar to category, tag, and tax violations.

Select an active vendor on the expense to clear the error.

# FAQ

## Do I have to set a vendor for a non-reimbursable expense?

No. You can leave the **Vendor** field blank. Expensify follows the [Certinia export order](#how-expensify-chooses-a-vendor-when-exporting-to-certinia) to find an account for the expense.

## Who can see or edit the Vendor field on an expense?

If you can view an expense, you can see its **Vendor** field. If you can edit the expense, you can also change its **Vendor** field.

## Can a vendor be assigned on a reimbursable expense?

No. The **Vendor** field only shows on non-reimbursable expenses. Reimbursable expenses continue to export as one Payable Invoice made out to the employee.

## Does manually assigning a vendor stop automatic matching?

Yes. Once a member manually assigns a vendor to an expense, Expensify preserves that selection and won't replace it with automatic matching.

## Why don't I see any vendors to choose from?

The vendor selector shows **No vendors found** when your Certinia vendor list is empty. Add the vendors in Certinia, then sync the connection again.

## Why is vendor matching missing on my Certinia PSA workspace?

Vendor matching is only available for Certinia FFA connections. Certinia PSA and SRP connections don't support vendor matching.
