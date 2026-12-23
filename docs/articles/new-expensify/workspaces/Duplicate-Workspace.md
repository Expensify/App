---
title: Duplicate Workspace
description: Learn how to duplicate a workspace to quickly create a new workspace with the same structure and settings as an existing one.
keywords: [New Expensify, duplicate workspace, copy workspace, workspace settings, create new workspace, Expensify workspace]
internalScope: Audience is Workspace Admins. Covers how to duplicate an existing workspace, including which settings are copied and how to review before creating the new workspace. Does not cover configuring or deleting workspaces.
---

# Duplicate Workspace 

Duplicating a workspace helps Workspace Admins quickly create a new workspace using the same structure, settings, and configurations from an existing one. This is ideal when setting up multiple workspaces with similar configurations, categories, or accounting connections.

---

## Who can duplicate a workspace in Expensify
Only workspace admins can duplicate an existing workspace. Members without admin access won't see **Duplicate** when selecting a workspace.

---

## How to duplicate a workspace
Follow these steps to create a new workspace based on an existing one:

1. In the navigation tabs (on the left on web, and at the bottom on mobile), go to **Workspaces**.
2. Select the workspace you want to duplicate:
   - On web: Select its checkbox, then select **Duplicate** from the selection bar. If it isn't shown, select **More (⋮)** first.
   - On mobile: Long-press the workspace, select **Select**, then select **1 selected** and **Duplicate**.
3. Enter a name for your new workspace.  
4. Choose which data and settings to carry over. You can select from:
   - Overview  
   - Currency
   - Members  
   - Reports  
   - Accounting Connection  
   - Categories  
   - Tags  
   - Taxes  
   - Workflows  
   - Rules  
   - Expense defaults
   - Distance Rates  
   - Per Diem  
   - Invoices
   - Travel
   - Time
   - Receipt partners
5. If you choose to copy Members, review and confirm your selections before proceeding.  
6. Click **Continue** to create your new workspace.

![Choose which data and settings to carry over]({{site.url}}/assets/images/ExpensifyHelp-DuplicateWorkspace_02.png){:width="100%"}

---

## What happens after duplicating a workspace
Once duplication is complete:
- A new workspace will appear in your **Workspaces** list.  
- The new workspace will include all selected settings and configurations.  
- Any copied Members will retain their assigned roles.

---

# FAQ

## Does duplicating a workspace copy approval workflows?
Yes. If you select **Workflows** when duplicating, all approval steps and settings from the original workspace will carry over.

## Can I change which workspace settings are copied after duplication?
No. Once the new workspace is created, you’ll need to manually adjust any settings you didn’t include during duplication.

## Does duplicating a workspace copy my invoicing details?
No. When you select **Invoices**, the new workspace has invoicing enabled, but the **Invoicing details**—including **Company name**, **Company website**, and the connected bank account—are not copied. Because these details are set up per workspace, you’ll need to enter them again in the new workspace before sending an invoice.

## Does duplicating a workspace affect the original one?
No. The original workspace remains unchanged. Duplication creates a separate, independent workspace with the settings you selected.

## Can I rename or delete a duplicated workspace later?
Yes. You can rename or delete any workspace at any time under **Workspaces > Settings > Workspace Info**.
