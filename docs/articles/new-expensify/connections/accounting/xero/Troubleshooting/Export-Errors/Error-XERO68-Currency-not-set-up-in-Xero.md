---
title: Error XERO68 - Currency not set up in Xero
description: Resolve the error "Currency not set up or enabled in Xero" by adding the currency in Xero, syncing your workspace, and exporting again.
keywords: XERO68, Xero currency not enabled, add currency Xero, multi-currency Xero setup, Expensify Xero export error, Workspace Admin
internalScope: Audience is Workspace Admins using the Xero integration in New Expensify. Covers resolving the XERO68 export error related to missing or disabled currencies in Xero. Does not cover authentication or chart of accounts issues.
---

# Error XERO68 - Currency not set up in Xero

If you see the error:

XERO68 Export Error: Currency not set up or enabled in Xero. Please add the currency in Xero, and try exporting again.

This means the report currency used in the Workspace is not enabled in Xero.

Xero must have the currency added before transactions can be exported.

---

## Why the XERO68 Export Error Happens in Xero

The XERO68 error typically occurs when:

- An expense or report uses a currency that has not been added in Xero.
- Multi-currency is not enabled in the Xero organization.
- Xero does not recognize the currency during export.

If the currency is not enabled, Xero blocks the transaction.

This is a currency configuration issue in Xero, not a connection issue.

---

# How to Fix the XERO68 Export Error

Follow the steps below to enable the required currency and retry the export.

---

## Add the Currency in Xero

1. Log in to Xero with appropriate admin permissions.
2. Go to **Settings > General Settings > Currencies**.
3. Click **Add Currency**.
4. Select the required currency.
5. Click **Save**.

Note: Enabling additional currencies requires a Xero subscription plan that supports multi-currency.

---

## Run Sync in the Workspace

On web:

1. Go to **Settings > Workspaces**.
2. Select your Workspace.
3. Select **Connections**, then select **Configure** next to Xero.
4. Select **More (⋮)**.
5. Select **Sync now**.

On mobile:

1. Tap the navigation tabs on the bottom.
2. Tap **Workspaces**.
3. Select your Workspace.
4. Select **Connections**, then select **Configure** next to Xero.
5. Select **More (⋮)**.
6. Select **Sync now**.

---

## Retry the Export

1. Open the report.
2. Retry exporting to Xero.

If the currency is enabled in Xero, the export should complete successfully.

---

# FAQ

## Does the XERO68 Error Affect Only Certain Reports?

Yes. It affects reports that use a currency not yet enabled in Xero.

## Do I Need Xero Admin Access to Add Currencies?

Yes. Enabling additional currencies in Xero requires appropriate admin permissions and a subscription plan that supports multi-currency.
