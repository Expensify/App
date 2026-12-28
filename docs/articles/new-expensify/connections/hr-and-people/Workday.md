---
title: Workday
description: Learn how to connect Workday to your Expensify workspace, complete the initial setup, and automatically sync employees and approval workflows.
keywords: [New Expensify, Workday, Workday integration, connect Workday, HR integration, employee sync, approval workflow]
internalScope: Audience is Workspace Admins on Control plans. Covers connecting Workday, completing the initial setup, configuring approval mode, and running the initial employee sync. Does not cover accounting integrations.
---

# Workday

Connect Workday to your Expensify workspace to automatically sync employees and approval workflows. After the initial setup, Expensify keeps your workspace up to date with daily employee syncs.

Once connected, the integration can:

- Add new employees to your Expensify workspace.
- Update approval workflows based on manager relationships in Workday.
- Remove terminated employees from the workspace.
- Automatically sync employee data every day.

---

## Who can connect Workday to Expensify

To connect Workday, you must:

- Be a Workspace Admin on a Control workspace in Expensify.
- Be an administrator in Workday.
- Ensure every employee in Workday has a work email address.

If you're an admin of a workspace that's already connected to Workday, you can reuse that connection for another workspace. You choose which groups to sync with each workspace during **Complete setup**.

To prepare access in Workday before you connect, follow the [ISU setup guide](https://expensify.integrations.guide/articles/5699428) or the [OAuth setup guide](https://expensify.integrations.guide/articles/9891389). The [permissions guide](https://expensify.integrations.guide/articles/9176420) lists the Workday permissions the connection needs.

---

## How to connect Workday to Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces**.
2. Click the workspace you want to connect to Workday.
3. Select **Connections**.
4. Select **Workday**.
5. If **Existing connections** opens, select the workspace whose connection you want to reuse, then skip to step 8. To set up a new connection instead, select **Create new connection**. When the connection window opens, sign in with your Workday administrator account and authorize Expensify to access your Workday account.
6. Wait for the initial connection to complete.
7. After the connection is established, Workday displays a green status indicator.
8. Select **Configure** next to Workday, then select **Complete setup**.
9. Choose which Workday data to sync with this workspace, then click **Save**.
10. Wait for the initial sync to complete.

> **Note:** During the initial sync, you'll see a **Your connection is syncing** message. The initial sync can take several minutes to complete, especially for larger Workday accounts, so keep the page open until the sync finishes.

---

## What happens after you connect Workday to Expensify

After the initial sync finishes:

- The Workday connection displays the **Last synced** timestamp.
- Active employees in Workday are added to the workspace.
- Employees who don't already have an Expensify account receive an email invitation to finish setting up their account.
- The **Members** tab displays synced employees.
- You can configure the workspace's **Approval mode** and **Final approver** by selecting **Configure** next to Workday on the **Connections** page.

Expensify also runs a daily auto-sync to keep employee data up to date:

- Employee information and manager relationships are updated to match Workday.
- Terminated employees in Workday are removed from the workspace automatically.
  
---

## How to configure the approval mode for Workday

After the initial sync, choose how expense reports are routed for approval.

- **Basic Approval** — All employees submit reports to a single final approver.
- **Manager Approval** — Employees submit reports to their direct manager from Workday before the final approver.
- **Custom Approval** — Employees are synced from Workday, but approval workflows are managed manually in Expensify.

Changes to **Approval mode** and **Final approver** are made by selecting **Configure** next to Workday on the **Connections** page.

---

## What happens to approval workflows after connecting Workday

When **Basic approval** or **Manager approval** is selected:

- The **Approvals** setting under **Workflows** is locked on.
- The page displays **Configure via Workday**.
- Approval workflows must be managed from the Workday connection settings instead of the **Workflows** page.

When **Custom approval** is selected:

- Approval workflows remain editable in **Workflows**.
- You can manage approval routing manually in Expensify.
  
---

## How to manually refresh the Workday sync

After connecting Workday, a daily auto-sync runs to keep your workspace members up to date with Workday. You can also refresh the sync manually.

To refresh the sync manually:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces**.
2. Click the name of the workspace connected to Workday.
3. Select **Connections**, then select **Configure** next to Workday.
4. Select **More (⋮)**, then select **Sync now**.
5. Stay on the page and wait for the sync to complete. The **Workday sync complete** screen then opens with the **Added**, **Removed**, and **Skipped** employee counts.

Manual syncs are limited to two per day. If you've reached the limit, you'll see **You've reached your sync limit for the day**.

---

## How to disconnect Workday from Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces**.
2. Click the name of the workspace connected to Workday.
3. Select **Connections**, then select **Configure** next to Workday.
4. Select **More (⋮)**, then select **Disconnect**.
5. Confirm by selecting **Disconnect** again.

Disconnecting Workday stops future employee syncs and unlocks the **Approvals** setting so approval workflows can be managed in Expensify again. Existing workspace members remain in the workspace.

---

# FAQ

## Can I sync employees to different Expensify workspaces?

Yes. Reuse an existing Workday connection when connecting another workspace, then select **Complete setup** and choose which groups to sync with that workspace. Set the approval mode and final approver separately for each workspace.

## Why were some employees skipped during sync?

Employees may be skipped if they do not have a work email address in Workday, or if they are not active employees. On the **Workday sync complete** screen, click **Skipped** to see each skipped employee and the reason they were skipped.

## Will my employees receive a notification when synced?

Yes. Each synced employee that is newly invited to a workspace receives a welcome email at their work email address with account setup instructions.

## Why is Workday connected but my employees haven't synced?

Connecting Workday authorizes the integration. To start importing employees, select **Configure** next to Workday on the **Connections** page, select **Complete setup**, choose the data to sync, and select **Save**.

## Why can't I sync Workday again today?

Manual syncs are limited to two per day. If you've already synced twice, the next sync runs automatically the following day.
