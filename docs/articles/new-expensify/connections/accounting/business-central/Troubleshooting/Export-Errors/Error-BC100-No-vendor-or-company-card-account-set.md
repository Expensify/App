---
title: Error BC100 - No vendor or company card account set
description: Resolve the BC100 export error by selecting a vendor or company card account for a Business Central journal export.
keywords: [BC100, BC100 export error, no Business Central vendor set, company card account, general journal, workspace admin]
internalScope: Audience is workspace admins exporting company card expenses as general journals to Dynamics 365 Business Central. Covers resolving BC100 when neither a vendor nor a company card account is configured. Does not cover purchase invoices without a vendor (BC96) or missing synced bank accounts (BC56).
contentType: task
platform: [web, mobile]
order: 100
---

# Error BC100 - No vendor or company card account set

## What the BC100 export error means

If a report shows this error:

> BC100 Export Error: No Business Central vendor is set for company card expense [merchant]. Select a vendor on the expense, a default company card vendor, or a company card account in the export settings, then try exporting again.

The company card expense is set to export as a general journal, but it has neither a vendor nor a company card account to post to.

## How to fix the BC100 export error in Business Central

Choose a vendor for the expense or a company card account, based on how you want to record the expense in Business Central.

To select a vendor on the expense:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports** and open the report.
2. Open the expense named in the error, then select **Vendor** and choose the appropriate Business Central vendor.
3. Export the report again.

To configure a default vendor or company card account:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Accounting**.
2. Under **Dynamics 365 Business Central**, select **Export**.
3. Select **Default company card vendor** or **Company card account**, then choose the appropriate vendor or account.
4. Export the report again.

If you use **Configure exporting to multiple accounts**, you can instead select an account for the card program or individual card.

## When to contact Concierge

Contact Concierge if the error still appears after you select a vendor or company card account and export the report again.
