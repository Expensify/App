---
title: Error NS0055 - Vendor does not have access to the transaction currency
description: Resolve the error "The vendor doesn't have access to the transaction currency" by adding the currency to the vendor's Financial tab in NetSuite.
keywords: NS0055, NetSuite vendor currency error, vendor does not have access to currency NetSuite, add currency to vendor Financial tab NetSuite, transaction currency error NetSuite, Expensify NetSuite integration, Workspace Admin
internalScope: Audience is Workspace Admins using the NetSuite integration. Covers resolving the NS0055 export error caused by vendor currency access issues in NetSuite. Does not cover subsidiary or employee record mismatches.
---

# Error NS0055 - Vendor does not have access to the transaction currency

If you see the error:

NS0055 Export Error: The vendor doesn’t have access to the transaction currency. Add the currency to the vendor’s 'Financial tab' in NetSuite.

This means the vendor record in NetSuite does not support the currency used on the report.

NetSuite requires vendors to have access to the transaction currency before the export can succeed.

---

## Why the NS0055 Export Error Happens in NetSuite

The NS0055 error typically occurs when:

- The report currency differs from the vendor’s allowed currencies in NetSuite.
- The vendor record does not include that currency on the **Financial** tab.
- Multi-currency is enabled, but the vendor is restricted to a specific currency.

If the vendor does not have the transaction currency assigned, NetSuite blocks the export.

This is a vendor currency configuration issue, not a subsidiary or employee record mismatch.

---

## How to Fix the NS0055 Export Error

Follow the steps below to add the correct currency to the vendor record.

### Add the Currency to the Vendor Record in NetSuite

1. Log in to NetSuite as an administrator.
2. Locate the vendor record associated with the report creator or submitter.
3. Open the vendor profile.
4. Navigate to the **Financial** tab.
5. Add the corresponding transaction currency.
6. Click **Save**.

Confirm the vendor now has access to the report currency.

### Sync the Workspace in Expensify

After updating the vendor record:

On web:

1. Go to the navigation tabs on the left and select **Workspaces**.
2. Select your Workspace.
3. Select **Connections**, then select **Configure** next to NetSuite.
4. Select **More (⋮)**.
5. Select **Sync now**.

On mobile:

1. Tap the navigation tabs on the bottom and select **Workspaces**.
2. Select your Workspace.
3. Select **Connections**, then select **Configure** next to NetSuite.
4. Select **More (⋮)**.
5. Select **Sync now**.

### Retry the Export

1. Open the report.
2. Retry exporting to NetSuite.

If the vendor has access to the correct currency, the export should complete successfully.

---

# FAQ

## Does the NS0055 Export Error Affect Only Certain Currencies?

Yes. The error appears only when the report currency is not enabled on the vendor record in NetSuite.

## Do I Need NetSuite Admin Access to Fix the NS0055 Export Error?

Yes. Updating vendor currency settings requires appropriate NetSuite permissions.

## Do I Need to Reconnect the Integration?

No. Adding the currency to the vendor and selecting **Sync Now** is typically sufficient.
