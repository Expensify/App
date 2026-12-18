---
title: Error XERO45 - Xero rejected the connection's credentials
description: Resolve the error "Unable to sync Xero data because Xero rejected the connection's credentials" by reconnecting Xero in your workspace and syncing again.
keywords: XERO45, XERO45 sync error, Xero rejected credentials, reconnect Xero New Expensify, enter your credentials Xero, Expensify Xero integration, Workspace Admin
internalScope: Audience is Workspace Admins using the Xero integration in New Expensify. Covers resolving the XERO45 sync error that appears when Xero rejects the credentials stored for the connection, including reconnecting without disconnecting first. Does not cover Xero export mapping configuration, and does not cover temporary problems reaching Xero, which report XERO46 instead.
---

# Error XERO45 - Xero rejected the connection's credentials

If you see the error:

XERO45 Sync Error: Unable to sync Xero data because Xero rejected the connection's credentials. Please reconnect Xero in the workspace.

This means Xero turned down the credentials stored for the connection, so the sync could not run.

While the error is showing, the Xero configuration options are hidden. They come back once the connection is authorized again.

---

## Why the XERO45 sync error happens in Xero

The XERO45 error typically indicates:

- Access for Expensify was revoked in Xero.
- The Xero login used to create the connection no longer has access to the organization.

This is a connection issue, not an export mapping issue.

A temporary problem reaching Xero, such as a timed-out request or a busy Xero API, is reported as XERO46 instead. That error usually clears on its own and does not need a reconnection.

---

## How to reconnect Xero after the XERO45 sync error

You do not need to disconnect Xero first. Reconnecting restores access while keeping your imported data and your Xero configuration.

On web:

1. Go to **Settings > Workspaces**.
2. Select your Workspace.
3. Select **Connections**, then select **Configure** next to Xero.
4. Select **More (⋮)**.
5. Click **Enter your credentials**.
6. Log in to Xero using an account with admin access to the connected organization.
7. Review the access permissions and click **Allow Access**.

On mobile:

1. Tap the navigation tabs on the bottom.
2. Tap **Workspaces**.
3. Select your Workspace.
4. Select **Connections**, then select **Configure** next to Xero.
5. Select **More (⋮)**.
6. Tap **Enter your credentials** and complete the authorization flow.

If the Workspace is not connected to Xero at all, [learn how to connect to Xero](/articles/new-expensify/connections/accounting/xero/Connect-to-Xero).

---

## How to run a Xero sync after reconnecting

1. Select **Workspaces > [workspace name] > Connections**, then select **Configure** next to Xero.
2. Select **More (⋮)**.
3. Select **Sync now**.
4. Retry any exports that failed while the error was showing.

---

# FAQ

## Do I need to disconnect Xero before reconnecting?

No. Reconnecting on its own is enough, and it keeps your settings. Disconnecting removes imported options and configuration, so it creates extra work without fixing anything.

## Do I need Xero admin access to reconnect?

Yes. You must sign in with a Xero account that has admin access to the connected organization.

## Why are my Xero settings missing while the error is showing?

The configuration options are hidden while the connection cannot be verified. They reappear after you reconnect, with your previous settings intact.

## Does this error affect all syncs?

Yes. While the credentials are rejected, every sync and export to Xero fails until the connection is authorized again.

## Why does the XERO45 error keep coming back after reconnecting?

If access for Expensify is revoked in Xero again, or the Xero login used for the connection loses access to the organization, the credentials are rejected again. Reconnect using a Xero login that keeps admin access to the organization.

## Does the XERO45 error mean data was lost in Xero?

No. A rejected credential stops Expensify from reaching Xero. Nothing already in Xero is changed or removed.
